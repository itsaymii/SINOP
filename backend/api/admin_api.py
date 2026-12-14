"""API for the in-app admin console: managing users, the security log and
announcements. Every view here is for admins only. Figures about money live in
admin_analytics.py and are only ever totals across users."""

from datetime import timedelta
from decimal import ROUND_HALF_UP, Decimal

from django.contrib.auth import get_user_model
from django.db import transaction as db_transaction
from django.db.models import Count, DecimalField, Exists, F, Max, OuterRef, Q, Sum, Value
from django.db.models.functions import Coalesce
from django.utils import timezone
from rest_framework import serializers, status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response

from .authentication import ExpiringTokenAuthentication
from .models import (
    BroadcastNotification,
    Budget,
    Feedback,
    FinancialAccount,
    Notification,
    SavingsGoal,
    SecurityLog,
    Transaction,
)
from .serializers import check_new_password, get_user_profile
from .services import bootstrap_user_data, ensure_profile, first_day_of_month

User = get_user_model()

MONEY = DecimalField(max_digits=14, decimal_places=2)
ZERO = Value(Decimal('0.00'), output_field=MONEY)

# A user counts as active when they signed in or recorded something this recently.
ACTIVE_DAYS = 30


class AdminPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 500


class AdminOnlyMixin:
    authentication_classes = [ExpiringTokenAuthentication]
    permission_classes = [IsAdminUser]


def money(value):
    return str((value or Decimal('0')).quantize(Decimal('0.01')))


def percent(part, whole):
    if not whole:
        return None
    return int((Decimal(part) * 100 / Decimal(whole)).quantize(Decimal('1'), rounding=ROUND_HALF_UP))


def display_name(user):
    profile = get_user_profile(user)
    return (profile.full_name if profile and profile.full_name else '') or user.email


def log_admin_event(request, title):
    from .views import log_security_event

    log_security_event(request, title, user=request.user)


def active_cutoff():
    return timezone.now() - timedelta(days=ACTIVE_DAYS)


def recent_activity_filter(cutoff):
    """Users who signed in, or recorded a transaction, since `cutoff`."""
    recent_transaction = Transaction.objects.filter(user=OuterRef('pk'), created_at__gte=cutoff)
    return Q(last_login__gte=cutoff) | Q(Exists(recent_transaction))


# --- Users -------------------------------------------------------------------

class AdminUserSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    account_count = serializers.IntegerField(read_only=True)
    transaction_count = serializers.IntegerField(read_only=True)
    last_activity = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id', 'email', 'full_name', 'is_active', 'date_joined', 'last_login',
            'last_activity', 'account_count', 'transaction_count',
        ]

    def get_full_name(self, user):
        profile = get_user_profile(user)
        return profile.full_name if profile else ''

    def get_last_activity(self, user):
        moments = [moment for moment in (user.last_login, getattr(user, 'last_transaction', None)) if moment]
        return max(moments).isoformat() if moments else None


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


class AdminUserUpdateSerializer(serializers.Serializer):
    email = serializers.EmailField(required=False)
    full_name = serializers.CharField(max_length=150, required=False)
    is_active = serializers.BooleanField(required=False)

    def to_internal_value(self, data):
        # A string like "no" must not quietly turn an account on or off.
        if 'is_active' in data and not isinstance(data.get('is_active'), bool):
            raise ValidationError({'is_active': 'Send true or false.'})
        return super().to_internal_value(data)

    def validate_full_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Enter a name.')
        return value

    def validate_email(self, value):
        email = value.strip().lower()
        target = self.context['target']
        taken = User.objects.filter(Q(email__iexact=email) | Q(username__iexact=email)).exclude(pk=target.pk)
        if taken.exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return email


class AdminSetPasswordSerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_password(self, value):
        check_new_password(value, self.context['target'])
        return value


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
                last_transaction=Max('transactions__created_at'),
            )
            .order_by('-date_joined')
        )
        params = self.request.query_params
        search = params.get('search', '').strip()
        if search:
            queryset = queryset.filter(Q(email__icontains=search) | Q(profile__full_name__icontains=search))
        state = params.get('status', '')
        if state == 'active':
            queryset = queryset.filter(is_active=True)
        elif state == 'off':
            queryset = queryset.filter(is_active=False)
        elif state:
            raise ValidationError({'status': 'Use active or off.'})
        activity = params.get('activity', '')
        recent = recent_activity_filter(active_cutoff())
        if activity == 'recent':
            queryset = queryset.filter(recent)
        elif activity == 'quiet':
            queryset = queryset.exclude(recent).filter(transaction_count__gt=0)
        elif activity == 'never':
            queryset = queryset.filter(transaction_count=0)
        elif activity:
            raise ValidationError({'activity': 'Use recent, quiet or never.'})
        return queryset

    def row(self, user):
        return AdminUserSerializer(self.get_queryset().get(pk=user.pk)).data

    def list(self, request):
        page = self.paginate_queryset(self.get_queryset())
        return self.get_paginated_response(AdminUserSerializer(page, many=True).data)

    def retrieve(self, request, pk=None):
        """One user's details for the admin: counts and totals, never single transactions.
        Every look is written to the security log."""
        target = self.get_object()
        today = timezone.localdate()
        month_start = first_day_of_month(today)
        next_month = (month_start.replace(day=28) + timedelta(days=4)).replace(day=1)

        this_month = (
            Transaction.objects.filter(user=target, transaction_date__gte=month_start, transaction_date__lt=next_month)
            .exclude(transaction_type='transfer')
            .values(currency=F('account__currency'))
            .annotate(
                income=Coalesce(Sum('amount', filter=Q(transaction_type='income')), ZERO),
                expense=Coalesce(Sum('amount', filter=Q(transaction_type='expense')), ZERO),
            )
            .order_by('currency')
        )
        budgets = Budget.objects.filter(user=target, month=month_start).annotate(
            spent=Coalesce(
                Sum(
                    'category__transactions__amount',
                    filter=Q(
                        category__transactions__user=target,
                        category__transactions__transaction_type='expense',
                        category__transactions__transaction_date__gte=month_start,
                        category__transactions__transaction_date__lt=next_month,
                    ),
                ),
                ZERO,
            )
        )
        goals = SavingsGoal.objects.filter(user=target)
        goal_figures = goals.aggregate(target=Coalesce(Sum('target_amount'), ZERO), saved=Coalesce(Sum('current_amount'), ZERO))
        transactions = Transaction.objects.filter(user=target)
        dates = transactions.aggregate(last=Max('transaction_date'), count=Count('id'))
        first_date = transactions.order_by('transaction_date').values_list('transaction_date', flat=True).first()
        accounts = FinancialAccount.objects.filter(user=target)

        log_admin_event(request, f'Admin viewed user details: {target.email}')

        data = self.row(target)
        data['details'] = {
            'accounts': accounts.count(),
            'active_accounts': accounts.filter(is_active=True).count(),
            'transactions': dates['count'],
            'first_transaction_date': first_date.isoformat() if first_date else None,
            'last_transaction_date': dates['last'].isoformat() if dates['last'] else None,
            'this_month': [
                {'currency': row['currency'], 'income': money(row['income']), 'expense': money(row['expense'])}
                for row in this_month
            ],
            'budgets_this_month': budgets.count(),
            'budgets_over': sum(1 for budget in budgets if budget.spent > budget.amount),
            'goals': goals.count(),
            'goals_completed': goals.filter(current_amount__gte=F('target_amount')).count(),
            'goals_progress': percent(goal_figures['saved'], goal_figures['target']),
            'feedback': Feedback.objects.filter(user=target).count(),
            'failed_logins_week': SecurityLog.objects.filter(
                status='failed',
                title__icontains=target.email,
                created_at__gte=timezone.now() - timedelta(days=7),
            ).count(),
        }
        data['recent_security'] = AdminSecurityLogRowSerializer(
            SecurityLog.objects.filter(user=target).order_by('-created_at')[:5], many=True
        ).data
        return Response(data)

    @db_transaction.atomic
    def create(self, request):
        serializer = AdminUserCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user = User.objects.create_user(username=data['email'], email=data['email'], password=data['password'])
        ensure_profile(user, data['full_name'])
        bootstrap_user_data(user)
        log_admin_event(request, f'User account created by admin: {user.email}')
        return Response(self.row(user), status=status.HTTP_201_CREATED)

    @db_transaction.atomic
    def partial_update(self, request, pk=None):
        target = self.get_object()
        serializer = AdminUserUpdateSerializer(data=request.data, context={'target': target})
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if not data:
            raise ValidationError({'detail': 'Send email, full_name or is_active.'})

        if 'full_name' in data:
            profile = ensure_profile(target, data['full_name'])
            if profile.full_name != data['full_name']:
                profile.full_name = data['full_name']
                profile.save(update_fields=['full_name', 'updated_at'])
            log_admin_event(request, f'User name changed by admin: {target.email}')

        if 'email' in data and data['email'] != target.email:
            old_email = target.email
            target.email = data['email']
            target.username = data['email']
            target.save(update_fields=['email', 'username'])
            log_admin_event(request, f'User email changed by admin: {old_email} to {target.email}')

        if 'is_active' in data and data['is_active'] != target.is_active:
            target.is_active = data['is_active']
            target.save(update_fields=['is_active'])
            if not target.is_active:
                Token.objects.filter(user=target).delete()
            word = 'turned on' if target.is_active else 'turned off'
            log_admin_event(request, f'User account {word}: {target.email}')

        return Response(self.row(target))

    @action(detail=True, methods=['post'], url_path='set-password')
    def set_password(self, request, pk=None):
        """Give a user who is locked out a new password. They are signed out everywhere."""
        target = self.get_object()
        serializer = AdminSetPasswordSerializer(data=request.data, context={'target': target})
        serializer.is_valid(raise_exception=True)
        target.set_password(serializer.validated_data['password'])
        target.save(update_fields=['password'])
        Token.objects.filter(user=target).delete()
        log_admin_event(request, f'User password reset by admin: {target.email}')
        return Response({'detail': 'Password changed. The user was signed out everywhere.'})

    @db_transaction.atomic
    def destroy(self, request, pk=None):
        """Delete a user and everything they recorded. The admin must type the email to confirm."""
        target = self.get_object()
        confirm = (request.query_params.get('confirm') or request.data.get('confirm') or '').strip().lower()
        if confirm != target.email.lower():
            raise ValidationError({'confirm': 'Type the user\'s email to confirm the delete.'})
        email = target.email
        target.delete()
        log_admin_event(request, f'User account deleted by admin: {email}')
        return Response(status=status.HTTP_204_NO_CONTENT)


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
