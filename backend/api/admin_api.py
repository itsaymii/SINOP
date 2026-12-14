"""API for the in-app admin dashboard: users, transactions, budgets, logs and
announcements across the whole platform. Every view here is for admins only."""

from datetime import date
from decimal import ROUND_HALF_UP, Decimal

from django.contrib.auth import get_user_model
from django.db import transaction as db_transaction
from django.db.models import Count, DecimalField, OuterRef, Q, Subquery, Sum, Value
from django.db.models.functions import Coalesce
from rest_framework import serializers, status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.exceptions import ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response

from .authentication import ExpiringTokenAuthentication
from .models import BroadcastNotification, Budget, Notification, SecurityLog, Transaction
from .serializers import check_new_password, get_user_profile
from .services import bootstrap_user_data, ensure_profile

User = get_user_model()

MONEY = DecimalField(max_digits=14, decimal_places=2)
ZERO = Value(Decimal('0.00'), output_field=MONEY)


class AdminPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 500


class AdminOnlyMixin:
    authentication_classes = [ExpiringTokenAuthentication]
    permission_classes = [IsAdminUser]


def parse_date_param(value, name):
    if not value:
        return None
    try:
        return date.fromisoformat(value)
    except ValueError as error:
        raise ValidationError({name: 'Use the date format YYYY-MM-DD.'}) from error


def money(value):
    return str((value or Decimal('0')).quantize(Decimal('0.01')))


def display_name(user):
    profile = get_user_profile(user)
    return (profile.full_name if profile and profile.full_name else '') or user.email


# --- Users -------------------------------------------------------------------

class AdminUserSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    account_count = serializers.IntegerField(read_only=True)
    transaction_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = User
        fields = ['id', 'email', 'full_name', 'is_active', 'date_joined', 'last_login', 'account_count', 'transaction_count']

    def get_full_name(self, user):
        profile = get_user_profile(user)
        return profile.full_name if profile else ''


class AdminUserCreateSerializer(serializers.Serializer):
    email = serializers.EmailField()
    full_name = serializers.CharField(max_length=150)
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_email(self, value):
        email = value.strip().lower()
        if User.objects.filter(Q(email__iexact=email) | Q(username__iexact=email)).exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return email

    def validate(self, attrs):
        check_new_password(attrs['password'], User(email=attrs['email'], username=attrs['email']))
        return attrs


class AdminUserViewSet(AdminOnlyMixin, viewsets.GenericViewSet):
    """Regular (non-admin) users. Admin accounts are managed under admin/accounts."""

    serializer_class = AdminUserSerializer
    pagination_class = AdminPagination

    def get_queryset(self):
        queryset = (
            User.objects.filter(is_staff=False)
            .select_related('profile')
            .annotate(
                account_count=Count('financial_accounts', distinct=True),
                transaction_count=Count('transactions', distinct=True),
            )
            .order_by('-date_joined')
        )
        search = self.request.query_params.get('search', '').strip()
        if search:
            queryset = queryset.filter(Q(email__icontains=search) | Q(profile__full_name__icontains=search))
        state = self.request.query_params.get('status', '')
        if state == 'active':
            queryset = queryset.filter(is_active=True)
        elif state == 'off':
            queryset = queryset.filter(is_active=False)
        elif state:
            raise ValidationError({'status': 'Use active or off.'})
        return queryset

    def list(self, request):
        page = self.paginate_queryset(self.get_queryset())
        return self.get_paginated_response(AdminUserSerializer(page, many=True).data)

    @db_transaction.atomic
    def create(self, request):
        serializer = AdminUserCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user = User.objects.create_user(username=data['email'], email=data['email'], password=data['password'])
        ensure_profile(user, data['full_name'])
        bootstrap_user_data(user)
        from .views import log_security_event

        log_security_event(request, f'User account created by admin: {user.email}', user=request.user)
        created = self.get_queryset().get(pk=user.pk)
        return Response(AdminUserSerializer(created).data, status=status.HTTP_201_CREATED)

    def partial_update(self, request, pk=None):
        target = self.get_object()
        is_active = request.data.get('is_active')
        if not isinstance(is_active, bool):
            raise ValidationError({'is_active': 'Send true or false.'})
        target.is_active = is_active
        target.save(update_fields=['is_active'])
        if not is_active:
            Token.objects.filter(user=target).delete()
        from .views import log_security_event

        word = 'turned on' if is_active else 'turned off'
        log_security_event(request, f'User account {word}: {target.email}', user=request.user)
        return Response(AdminUserSerializer(self.get_queryset().get(pk=target.pk)).data)


# --- Transactions ------------------------------------------------------------

class AdminTransactionRowSerializer(serializers.ModelSerializer):
    user = serializers.SerializerMethodField()
    user_email = serializers.EmailField(source='user.email', read_only=True)
    category = serializers.SerializerMethodField()
    account = serializers.CharField(source='account.name', read_only=True)
    currency = serializers.CharField(source='account.currency', read_only=True)
    type = serializers.CharField(source='transaction_type', read_only=True)
    date = serializers.DateField(source='transaction_date', read_only=True)

    class Meta:
        model = Transaction
        fields = ['id', 'user', 'user_email', 'type', 'category', 'account', 'amount', 'currency', 'date', 'notes']

    def get_user(self, obj):
        return display_name(obj.user)

    def get_category(self, obj):
        return obj.category.name if obj.category else ''


class AdminTransactionListView(AdminOnlyMixin, ListAPIView):
    serializer_class = AdminTransactionRowSerializer
    pagination_class = AdminPagination

    def get_queryset(self):
        params = self.request.query_params
        queryset = Transaction.objects.select_related('user__profile', 'category', 'account').order_by('-transaction_date', '-id')
        kind = params.get('type', '')
        if kind:
            if kind not in dict(Transaction.TRANSACTION_TYPE_CHOICES):
                raise ValidationError({'type': 'Use income, expense or transfer.'})
            queryset = queryset.filter(transaction_type=kind)
        start = parse_date_param(params.get('start_date'), 'start_date')
        end = parse_date_param(params.get('end_date'), 'end_date')
        if start:
            queryset = queryset.filter(transaction_date__gte=start)
        if end:
            queryset = queryset.filter(transaction_date__lte=end)
        search = params.get('search', '').strip()
        if search:
            queryset = queryset.filter(
                Q(user__email__icontains=search)
                | Q(user__profile__full_name__icontains=search)
                | Q(category__name__icontains=search)
                | Q(notes__icontains=search)
            )
        return queryset

    def list(self, request, *args, **kwargs):
        queryset = self.get_queryset()
        totals = queryset.aggregate(
            income=Coalesce(Sum('amount', filter=Q(transaction_type='income')), ZERO),
            expense=Coalesce(Sum('amount', filter=Q(transaction_type='expense')), ZERO),
        )
        page = self.paginate_queryset(queryset)
        response = self.get_paginated_response(self.get_serializer(page, many=True).data)
        response.data['totals'] = {
            'income': money(totals['income']),
            'expense': money(totals['expense']),
            'net': money(totals['income'] - totals['expense']),
        }
        return response


# --- Budgets -----------------------------------------------------------------

class AdminBudgetListView(AdminOnlyMixin, ListAPIView):
    """Every user's budgets for one month, the most used first."""

    pagination_class = AdminPagination

    def get_month(self):
        value = self.request.query_params.get('month', '')
        if not value:
            return date.today().replace(day=1)
        try:
            year, month = value.split('-')[:2]
            return date(int(year), int(month), 1)
        except (ValueError, TypeError) as error:
            raise ValidationError({'month': 'Use the format YYYY-MM.'}) from error

    def get_queryset(self):
        month = self.get_month()
        spent = (
            Transaction.objects.filter(
                user=OuterRef('user'),
                category=OuterRef('category'),
                transaction_type='expense',
                transaction_date__year=month.year,
                transaction_date__month=month.month,
            )
            .values('user')
            .annotate(total=Sum('amount'))
            .values('total')
        )
        queryset = (
            Budget.objects.filter(month__year=month.year, month__month=month.month)
            .select_related('user__profile', 'category')
            .annotate(spent=Coalesce(Subquery(spent, output_field=MONEY), ZERO))
        )
        search = self.request.query_params.get('search', '').strip()
        if search:
            queryset = queryset.filter(
                Q(user__email__icontains=search) | Q(user__profile__full_name__icontains=search) | Q(category__name__icontains=search)
            )
        return queryset

    def list(self, request, *args, **kwargs):
        budgets = list(self.get_queryset())
        rows = []
        for budget in budgets:
            limit = budget.amount or Decimal('0')
            percent = int((budget.spent / limit * 100).quantize(Decimal('1'), rounding=ROUND_HALF_UP)) if limit > 0 else 0
            rows.append(
                {
                    'id': budget.id,
                    'user': display_name(budget.user),
                    'user_email': budget.user.email,
                    'category': budget.category.name,
                    'limit': money(limit),
                    'spent': money(budget.spent),
                    'percent': percent,
                    'alert_threshold': budget.alert_threshold,
                }
            )
        rows.sort(key=lambda row: row['percent'], reverse=True)
        over = sum(1 for row in rows if row['percent'] >= 100)
        near = sum(1 for row in rows if row['alert_threshold'] <= row['percent'] < 100)
        page = self.paginate_queryset(rows)
        response = self.get_paginated_response(page)
        response.data['month'] = self.get_month().strftime('%Y-%m')
        response.data['over_limit'] = over
        response.data['near_limit'] = near
        return response


# --- Security logs -----------------------------------------------------------

class AdminSecurityLogRowSerializer(serializers.ModelSerializer):
    user = serializers.SerializerMethodField()

    class Meta:
        model = SecurityLog
        fields = ['id', 'title', 'user', 'ip_address', 'status', 'created_at']

    def get_user(self, obj):
        return obj.user.email if obj.user else ''


class AdminSecurityLogListView(AdminOnlyMixin, ListAPIView):
    serializer_class = AdminSecurityLogRowSerializer
    pagination_class = AdminPagination

    def get_queryset(self):
        queryset = SecurityLog.objects.select_related('user').order_by('-created_at')
        state = self.request.query_params.get('status', '')
        if state:
            if state not in dict(SecurityLog.STATUS_CHOICES):
                raise ValidationError({'status': 'Use success or failed.'})
            queryset = queryset.filter(status=state)
        search = self.request.query_params.get('search', '').strip()
        if search:
            queryset = queryset.filter(
                Q(title__icontains=search) | Q(user__email__icontains=search) | Q(ip_address__icontains=search)
            )
        return queryset


# --- Announcements -----------------------------------------------------------

class BroadcastHistorySerializer(serializers.ModelSerializer):
    sent_by = serializers.SerializerMethodField()

    class Meta:
        model = BroadcastNotification
        fields = ['id', 'title', 'message', 'notification_type', 'recipients_count', 'sent_by', 'created_at']

    def get_sent_by(self, obj):
        return obj.sent_by.email if obj.sent_by else ''


class AdminBroadcastHistoryView(AdminOnlyMixin, ListAPIView):
    serializer_class = BroadcastHistorySerializer
    pagination_class = AdminPagination
    queryset = BroadcastNotification.objects.select_related('sent_by').all()


def send_broadcast(request, title, message, notification_type):
    """Sends one notification to every active user who is not an admin, and keeps a record of it."""
    recipients = list(User.objects.filter(is_active=True, is_staff=False).values_list('id', flat=True))
    Notification.objects.bulk_create(
        [
            Notification(user_id=user_id, title=title, message=message, notification_type=notification_type)
            for user_id in recipients
        ]
    )
    return BroadcastNotification.objects.create(
        sent_by=request.user,
        title=title,
        message=message,
        notification_type=notification_type,
        recipients_count=len(recipients),
    )
