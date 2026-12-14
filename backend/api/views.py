from datetime import date
import ipaddress
from urllib.parse import urlparse
from django.conf import settings
from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.cache import cache
from django.core.mail import send_mail
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from django.db import transaction as db_transaction
from django.db.models import Count, Q
from rest_framework import permissions, status, viewsets
from .authentication import ExpiringTokenAuthentication, issue_token
from rest_framework.authtoken.models import Token
from rest_framework.exceptions import ValidationError
from rest_framework.decorators import action, api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import BaseThrottle, SimpleRateThrottle
from rest_framework.views import APIView

from .models import (
    BillReminder,
    Feedback,
    SecurityLog,
    Budget,
    Category,
    DashboardWidget,
    FinancialAccount,
    IncomeSource,
    Notification,
    RecurringTransaction,
    SavingsGoal,
    Transaction,
)
from .serializers import (
    AdminBroadcastSerializer,
    AdminCategorySerializer,
    BillReminderSerializer,
    FeedbackCreateSerializer,
    FeedbackSerializer,
    GoalContributionSerializer,
    BudgetSerializer,
    CategorySerializer,
    DashboardWidgetSerializer,
    FinancialAccountSerializer,
    IncomeSourceSerializer,
    LoginSerializer,
    NotificationSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    ProfileUpdateSerializer,
    RecurringTransactionSerializer,
    RegisterSerializer,
    SavingsGoalSerializer,
    TransactionSerializer,
    UserSerializer,
    UserSettingsSerializer,
    AdminAccountCreateSerializer,
    AdminAccountSerializer,
    AdminSetPasswordSerializer,
    OwnPasswordChangeSerializer,
    apply_transaction_effect,
    reverse_transaction_effect,
)
from .insights import money as money_text, totals as transaction_totals
from .admin_api import AdminPagination, BroadcastHistorySerializer, send_broadcast
from .automation import next_date, process_due_items
from .services import bootstrap_user_data, create_admin_user, ensure_settings

User = get_user_model()


def client_ip(request):
    """The visitor's IP address, or None when it cannot be read reliably."""
    candidate = BaseThrottle().get_ident(request) or ''
    candidate = candidate.split(',')[0].strip()
    try:
        return str(ipaddress.ip_address(candidate))
    except ValueError:
        return None


def log_security_event(request, title, user=None, succeeded=True):
    SecurityLog.objects.create(
        user=user,
        title=title[:255],
        ip_address=client_ip(request),
        status='success' if succeeded else 'failed',
    )


class UserOwnedModelViewSet(viewsets.ModelViewSet):
    authentication_classes = [ExpiringTokenAuthentication]
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return self.queryset.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


@api_view(['GET'])
def health_check(request):
    return Response(
        {
            'message': 'Django backend is connected.',
            'frameworks': ['React', 'Tailwind CSS', 'Django'],
            'status': 'ok',
        }
    )


class LoginThrottle(SimpleRateThrottle):
    """Limits login requests per IP address."""

    scope = 'login'

    def get_cache_key(self, request, view):
        return self.cache_format % {'scope': self.scope, 'ident': self.get_ident(request)}


class RegisterThrottle(SimpleRateThrottle):
    """Limits sign-ups per IP address, so no one can create accounts in bulk."""

    scope = 'register'

    def get_cache_key(self, request, view):
        return self.cache_format % {'scope': self.scope, 'ident': self.get_ident(request)}


def _login_failure_key(email):
    return f'login-failures:{email.strip().lower()}'


def login_is_locked(email):
    return cache.get(_login_failure_key(email), 0) >= settings.LOGIN_MAX_FAILED_ATTEMPTS


def record_login_failure(email):
    key = _login_failure_key(email)
    if cache.add(key, 1, settings.LOGIN_LOCKOUT_SECONDS):
        return
    try:
        cache.incr(key)
    except ValueError:
        cache.set(key, 1, settings.LOGIN_LOCKOUT_SECONDS)


def clear_login_failures(email):
    cache.delete(_login_failure_key(email))


TOO_MANY_LOGIN_ATTEMPTS = {
    'code': 'too_many_attempts',
    'detail': 'Too many wrong passwords for this email. Please wait 15 minutes or reset your password.',
}


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([RegisterThrottle])
def register(request):
    serializer = RegisterSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user = serializer.save()

    return Response(
        {
            'user': UserSerializer(user).data,
            'message': 'Account created successfully. Please log in with your credentials.',
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([LoginThrottle])
def login(request):
    serializer = LoginSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    email = serializer.validated_data['email']
    password = serializer.validated_data['password']

    # Checked before the password, so a locked email gives no hint either way.
    if login_is_locked(email):
        log_security_event(request, f'Login blocked after too many wrong passwords: {email}', succeeded=False)
        return Response(TOO_MANY_LOGIN_ATTEMPTS, status=status.HTTP_429_TOO_MANY_REQUESTS)

    user = authenticate(username=email, password=password)

    if user is None:
        record_login_failure(email)
        log_security_event(request, f'Failed login attempt: {email}', succeeded=False)
        return Response({'detail': 'Invalid email or password.'}, status=status.HTTP_400_BAD_REQUEST)

    clear_login_failures(email)
    log_security_event(request, 'Admin login' if user.is_staff else 'Login', user=user)
    bootstrap_user_data(user)
    token = issue_token(user)
    return Response(
        {
            'token': token.key,
            'user': UserSerializer(user).data,
            'message': 'Login successful.',
        }
    )


@api_view(['GET', 'PATCH'])
@authentication_classes([ExpiringTokenAuthentication])
@permission_classes([IsAuthenticated])
def me(request):
    bootstrap_user_data(request.user)

    if request.method == 'PATCH':
        serializer = ProfileUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()

    return Response({'user': UserSerializer(request.user).data})


@api_view(['POST'])
@authentication_classes([ExpiringTokenAuthentication])
@permission_classes([IsAuthenticated])
def logout(request):
    Token.objects.filter(user=request.user).delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


PASSWORD_RESET_EMAIL = {
    'tl': {
        'subject': 'I-reset ang password mo sa Sinop',
        'body': (
            'Hi,\n\n'
            'May humiling na i-reset ang password ng Sinop account na ito. '
            'Buksan ang link na ito para gumawa ng bagong password:\n\n{link}\n\n'
            'Gumagana lang ang link sa loob ng isang oras. '
            'Kung hindi ikaw ang humiling, huwag pansinin ang email na ito at hindi magbabago ang password mo.\n\n'
            'Sinop'
        ),
    },
    'en': {
        'subject': 'Reset your Sinop password',
        'body': (
            'Hi,\n\n'
            'Someone asked to reset the password for this Sinop account. '
            'Open this link to choose a new password:\n\n{link}\n\n'
            'The link works for one hour. '
            'If you did not ask for this, you can ignore this email and your password will stay the same.\n\n'
            'Sinop'
        ),
    },
}


class PasswordResetThrottle(SimpleRateThrottle):
    """Limits reset requests per IP address, so the form cannot be used to flood someone's inbox."""

    scope = 'password_reset'

    def get_cache_key(self, request, view):
        return self.cache_format % {'scope': self.scope, 'ident': self.get_ident(request)}


class PasswordResetEmailThrottle(SimpleRateThrottle):
    """Limits reset emails per email address, even when requests come from many IP addresses."""

    scope = 'password_reset_email'

    def get_cache_key(self, request, view):
        email = str(request.data.get('email', '') if hasattr(request.data, 'get') else '').strip().lower()
        if not email:
            return None
        return self.cache_format % {'scope': self.scope, 'ident': email}


def password_reset_is_ready():
    if not getattr(settings, 'PASSWORD_RESET_EMAIL_ENABLED', False):
        return False
    # On the live site, a link to localhost would lead nowhere, so treat a
    # missing FRONTEND_URL the same as email not being set up.
    frontend = urlparse(settings.FRONTEND_URL)
    if not settings.DEBUG and frontend.hostname in (None, 'localhost', '127.0.0.1'):
        return False
    return True


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([PasswordResetThrottle, PasswordResetEmailThrottle])
def password_reset_request(request):
    if not password_reset_is_ready():
        return Response(
            {
                'code': 'email_not_configured',
                'detail': 'Password reset by email is not set up yet. Please contact the Sinop admin.',
            },
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    serializer = PasswordResetRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    email = serializer.validated_data['email']
    language = serializer.validated_data.get('language') or 'tl'

    # Admin accounts are reset with `python manage.py ensure_admin`, not by email.
    user = User.objects.filter(email__iexact=email, is_active=True, is_staff=False).first()

    if user is not None and user.has_usable_password():
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)
        link = f"{settings.FRONTEND_URL}/reset-password?uid={uid}&token={token}"
        message = PASSWORD_RESET_EMAIL.get(language, PASSWORD_RESET_EMAIL['tl'])
        send_mail(
            message['subject'],
            message['body'].format(link=link),
            settings.DEFAULT_FROM_EMAIL,
            [user.email],
        )

    # The answer is the same whether or not the email has an account, so the
    # form cannot be used to find out who uses Sinop.
    return Response({'message': 'If an account uses this email, a reset link is on its way.'})


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([PasswordResetThrottle])
def password_reset_confirm(request):
    serializer = PasswordResetConfirmSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user = serializer.save()

    # Sign the account out everywhere, so an old session cannot keep using it.
    Token.objects.filter(user=user).delete()
    log_security_event(request, 'Password changed with a reset link', user=user)
    return Response({'message': 'Your password has been changed. Please log in with your new password.'})


class FinancialAccountViewSet(UserOwnedModelViewSet):
    queryset = FinancialAccount.objects.all()
    serializer_class = FinancialAccountSerializer

    def perform_destroy(self, instance):
        # Deleting an account would also delete its transactions, so only empty
        # accounts can be deleted. Accounts with history can be hidden instead.
        in_use = (
            Transaction.objects.filter(Q(account=instance) | Q(transfer_account=instance)).exists()
            or RecurringTransaction.objects.filter(account=instance).exists()
        )
        if in_use:
            raise ValidationError(
                {
                    'detail': 'This account has transactions. Hide it instead of deleting it.',
                    'code': 'account_in_use',
                }
            )
        instance.delete()


class CategoryViewSet(UserOwnedModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer

    def get_queryset(self):
        # Users can see the shared default categories, but change only their own.
        if self.request.method in permissions.SAFE_METHODS:
            return self.queryset.filter(Q(user=self.request.user) | Q(user__isnull=True))
        return super().get_queryset()


def parse_query_date(value, name):
    try:
        return date.fromisoformat(value)
    except ValueError as error:
        raise ValidationError({name: 'Use a date like 2026-12-31.'}) from error


class TransactionViewSet(UserOwnedModelViewSet):
    queryset = Transaction.objects.select_related('account', 'category', 'transfer_account').all()
    serializer_class = TransactionSerializer

    @db_transaction.atomic
    def perform_destroy(self, instance):
        # Undo the transaction's effect on its account(s) before removing it,
        # so balances match the transactions that are left.
        reverse_transaction_effect(instance)
        instance.delete()

    def get_queryset(self):
        queryset = super().get_queryset()
        transaction_type = self.request.query_params.get('type')
        category = self.request.query_params.get('category')
        account = self.request.query_params.get('account')
        start_date = self.request.query_params.get('start_date')
        end_date = self.request.query_params.get('end_date')
        search = self.request.query_params.get('search')
        sort = self.request.query_params.get('sort', '-transaction_date')

        if transaction_type:
            if transaction_type not in dict(Transaction.TRANSACTION_TYPE_CHOICES):
                raise ValidationError({'type': 'Use income, expense or transfer.'})
            queryset = queryset.filter(transaction_type=transaction_type)
        if category:
            if not category.isdigit():
                raise ValidationError({'category': 'Category must be a number.'})
            queryset = queryset.filter(category_id=int(category))
        if account:
            if not account.isdigit():
                raise ValidationError({'account': 'Account must be a number.'})
            # A transfer belongs to both of its accounts.
            queryset = queryset.filter(Q(account_id=int(account)) | Q(transfer_account_id=int(account)))
        if start_date:
            queryset = queryset.filter(transaction_date__gte=parse_query_date(start_date, 'start_date'))
        if end_date:
            queryset = queryset.filter(transaction_date__lte=parse_query_date(end_date, 'end_date'))
        if search:
            search = search.strip()[:100]
            queryset = queryset.filter(
                Q(notes__icontains=search)
                | Q(category__name__icontains=search)
                | Q(account__name__icontains=search)
                | Q(transfer_account__name__icontains=search)
            )

        allowed_sorts = {'transaction_date', '-transaction_date', 'amount', '-amount', 'created_at', '-created_at'}
        if sort in allowed_sorts:
            queryset = queryset.order_by(sort, '-created_at')
        return queryset

    @action(detail=False, methods=['get'])
    def summary(self, request):
        """Totals for the same filters the list uses, so the page can show them above the list."""
        income, expense, count = transaction_totals(self.get_queryset())
        transfers = self.get_queryset().filter(transaction_type='transfer').count()
        return Response(
            {
                'income': money_text(income),
                'expense': money_text(expense),
                'net': money_text(income - expense),
                'count': count,
                'transfers': transfers,
            }
        )

class BudgetViewSet(UserOwnedModelViewSet):
    queryset = Budget.objects.select_related('category').all()
    serializer_class = BudgetSerializer


class RecurringTransactionViewSet(UserOwnedModelViewSet):
    queryset = RecurringTransaction.objects.select_related('account', 'category').all()
    serializer_class = RecurringTransactionSerializer


class IncomeSourceViewSet(UserOwnedModelViewSet):
    queryset = IncomeSource.objects.select_related('account').all()
    serializer_class = IncomeSourceSerializer


class BillReminderViewSet(UserOwnedModelViewSet):
    queryset = BillReminder.objects.select_related('account', 'category').all()
    serializer_class = BillReminderSerializer

    @action(detail=True, methods=['post'])
    def mark_paid(self, request, pk=None):
        """Marks this period's bill as paid and moves it to the next due date."""
        bill = self.get_object()
        recorded = None
        if str(request.data.get('record_transaction', '')).lower() in ('1', 'true', 'yes'):
            # Also write the payment down as an expense, so the account balance follows.
            if bill.account is None or not bill.account.is_active:
                raise ValidationError({'record_transaction': 'Pick an account for this bill first.'})
            category = bill.category if bill.category and bill.category.category_type == 'expense' else None
            with db_transaction.atomic():
                recorded = Transaction.objects.create(
                    user=request.user,
                    account=bill.account,
                    category=category,
                    amount=bill.amount,
                    transaction_type='expense',
                    transaction_date=date.today(),
                    notes=bill.title[:255],
                )
                apply_transaction_effect(recorded)
        bill.due_date = next_date(bill.due_date, bill.frequency)
        bill.is_paid = False
        bill.save(update_fields=['due_date', 'is_paid', 'updated_at'])
        data = BillReminderSerializer(bill, context=self.get_serializer_context()).data
        if recorded is not None:
            data['recorded_transaction'] = recorded.id
        return Response(data)


class SavingsGoalViewSet(UserOwnedModelViewSet):
    queryset = SavingsGoal.objects.all()
    serializer_class = SavingsGoalSerializer

    @action(detail=True, methods=['post'])
    def contribute(self, request, pk=None):
        """Adds money to a goal, or takes it out with a negative amount. Never below zero."""
        goal = self.get_object()
        serializer = GoalContributionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        amount = serializer.validated_data['amount']
        new_amount = goal.current_amount + amount
        if new_amount < 0:
            raise ValidationError({'amount': 'You cannot take out more than the goal has saved.'})
        goal.current_amount = new_amount
        goal.save(update_fields=['current_amount', 'updated_at'])
        return Response(SavingsGoalSerializer(goal, context={'request': request}).data)


class NotificationViewSet(UserOwnedModelViewSet):
    queryset = Notification.objects.all()
    serializer_class = NotificationSerializer

    def list(self, request, *args, **kwargs):
        process_due_items(request.user)
        return super().list(request, *args, **kwargs)

    @action(detail=False, methods=['post'])
    def mark_all_read(self, request):
        updated = self.get_queryset().filter(is_read=False).update(is_read=True)
        return Response({'updated': updated})

    @action(detail=True, methods=['post'])
    def mark_read(self, request, pk=None):
        notification = self.get_object()
        notification.is_read = True
        notification.save(update_fields=['is_read'])
        return Response(NotificationSerializer(notification).data)


class DashboardWidgetViewSet(UserOwnedModelViewSet):
    queryset = DashboardWidget.objects.all()
    serializer_class = DashboardWidgetSerializer


class UserSettingsView(APIView):
    authentication_classes = [ExpiringTokenAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        settings = ensure_settings(request.user)
        return Response({'settings': UserSettingsSerializer(settings).data})

    def patch(self, request):
        settings = ensure_settings(request.user)
        serializer = UserSettingsSerializer(settings, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({'settings': serializer.data})


class FeedbackThrottle(SimpleRateThrottle):
    scope = 'feedback'

    def get_cache_key(self, request, view):
        return self.cache_format % {'scope': self.scope, 'ident': self.get_ident(request)}


@api_view(['POST'])
@authentication_classes([ExpiringTokenAuthentication])
@permission_classes([AllowAny])
@throttle_classes([FeedbackThrottle])
def submit_feedback(request):
    serializer = FeedbackCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user = request.user if request.user.is_authenticated else None
    serializer.save(user=user)
    return Response({'message': 'Thank you. Your message was sent to the Sinop team.'}, status=status.HTTP_201_CREATED)


class AdminDefaultCategoryViewSet(viewsets.ModelViewSet):
    """Default categories (no owner) that every user can pick. Admin only."""

    authentication_classes = [ExpiringTokenAuthentication]
    permission_classes = [IsAdminUser]
    serializer_class = AdminCategorySerializer

    def get_queryset(self):
        queryset = Category.objects.filter(user__isnull=True).annotate(
            transaction_total=Count('transactions', distinct=True),
            budget_total=Count('budgets', distinct=True),
            recurring_total=Count('recurring_transactions', distinct=True),
        ).order_by('category_type', 'name')
        category_type = self.request.query_params.get('type', '')
        if category_type:
            queryset = queryset.filter(category_type=category_type)
        return queryset

    def perform_create(self, serializer):
        category = serializer.save(user=None, is_default=True)
        log_security_event(self.request, f'Default category added: {category.name}', user=self.request.user)

    def perform_update(self, serializer):
        category = serializer.save()
        log_security_event(self.request, f'Default category changed: {category.name}', user=self.request.user)

    def destroy(self, request, *args, **kwargs):
        category = self.get_object()
        # Deleting a category that people use would delete their budgets with it
        # and leave their transactions without a category, so refuse it.
        in_use = category.transaction_total + category.budget_total + category.recurring_total
        if in_use:
            return Response(
                {
                    'detail': 'This category is in use, so it cannot be deleted. Rename it instead.',
                    'code': 'category_in_use',
                    'transactions': category.transaction_total,
                    'budgets': category.budget_total,
                    'recurring': category.recurring_total,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        name = category.name
        category.delete()
        log_security_event(request, f'Default category deleted: {name}', user=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminFeedbackViewSet(viewsets.ModelViewSet):
    """Lets the admin read feedback and mark it resolved."""

    authentication_classes = [ExpiringTokenAuthentication]
    permission_classes = [IsAdminUser]
    serializer_class = FeedbackSerializer
    pagination_class = AdminPagination
    http_method_names = ['get', 'patch', 'head', 'options']

    def get_queryset(self):
        queryset = Feedback.objects.select_related('user__profile').order_by('-created_at')
        state = self.request.query_params.get('status', '')
        if state:
            if state not in dict(Feedback.STATUS_CHOICES):
                raise ValidationError({'status': 'Use resolved or unresolved.'})
            queryset = queryset.filter(status=state)
        search = self.request.query_params.get('search', '').strip()
        if search:
            queryset = queryset.filter(Q(email__icontains=search) | Q(message__icontains=search))
        return queryset

    def partial_update(self, request, *args, **kwargs):
        feedback = self.get_object()
        new_status = request.data.get('status')
        if new_status not in dict(Feedback.STATUS_CHOICES):
            raise ValidationError({'status': 'Use resolved or unresolved.'})
        feedback.status = new_status
        feedback.save(update_fields=['status', 'updated_at'])
        return Response(FeedbackSerializer(feedback).data)


@api_view(['POST'])
@authentication_classes([ExpiringTokenAuthentication])
@permission_classes([IsAdminUser])
def admin_broadcast_notification(request):
    """Sends one notification to every active user who is not an admin."""
    serializer = AdminBroadcastSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    with db_transaction.atomic():
        broadcast = send_broadcast(request, data['title'], data['message'], data['notification_type'])
    log_security_event(request, f'Notification sent to {broadcast.recipients_count} users', user=request.user)
    return Response(
        {'sent_to': broadcast.recipients_count, 'broadcast': BroadcastHistorySerializer(broadcast).data},
        status=status.HTTP_201_CREATED,
    )


class IsSuperUser(permissions.BasePermission):
    """Only the main admin (a superuser) may manage admin accounts."""

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and user.is_staff and user.is_superuser)


def sign_out_everywhere(user):
    # Deleting the login token signs the account out of every browser.
    Token.objects.filter(user=user).delete()


class AdminAccountViewSet(viewsets.GenericViewSet):
    """Lets a superuser list, add, reset and turn off admin accounts.

    Admins cannot use the emailed password reset, so this is how a forgotten
    admin password is fixed. Accounts are turned off instead of deleted, so
    their security log history stays.
    """

    authentication_classes = [ExpiringTokenAuthentication]
    permission_classes = [IsSuperUser]
    serializer_class = AdminAccountSerializer

    def get_queryset(self):
        return User.objects.filter(is_staff=True).select_related('profile').order_by('-is_superuser', 'email')

    def list(self, request):
        return Response(AdminAccountSerializer(self.get_queryset(), many=True).data)

    def create(self, request):
        serializer = AdminAccountCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user = create_admin_user(data['email'], data['password'], data['full_name'])
        log_security_event(request, f'Admin account created: {user.email}', user=request.user)
        return Response(AdminAccountSerializer(user).data, status=status.HTTP_201_CREATED)

    def partial_update(self, request, pk=None):
        target = self.get_object()
        if 'is_active' not in request.data or not isinstance(request.data.get('is_active'), bool):
            raise ValidationError({'is_active': 'Send true or false.'})
        is_active = request.data['is_active']
        if target == request.user and not is_active:
            raise ValidationError({'is_active': 'You cannot turn off your own account.'})
        target.is_active = is_active
        target.save(update_fields=['is_active'])
        if not is_active:
            sign_out_everywhere(target)
        action_word = 'turned on' if is_active else 'turned off'
        log_security_event(request, f'Admin account {action_word}: {target.email}', user=request.user)
        return Response(AdminAccountSerializer(target).data)

    @action(detail=True, methods=['post'], url_path='set-password')
    def set_password(self, request, pk=None):
        target = self.get_object()
        serializer = AdminSetPasswordSerializer(data=request.data, context={'target_user': target})
        serializer.is_valid(raise_exception=True)
        target.set_password(serializer.validated_data['password'])
        target.save(update_fields=['password'])
        sign_out_everywhere(target)
        log_security_event(request, f'Admin password reset: {target.email}', user=request.user)
        return Response({'message': 'Password changed. That admin must sign in again with the new password.'})


@api_view(['POST'])
@authentication_classes([ExpiringTokenAuthentication])
@permission_classes([IsAdminUser])
def admin_change_own_password(request):
    """Lets any admin change their own password with their current one."""
    serializer = OwnPasswordChangeSerializer(data=request.data, context={'request': request})
    serializer.is_valid(raise_exception=True)
    request.user.set_password(serializer.validated_data['new_password'])
    request.user.save(update_fields=['password'])
    sign_out_everywhere(request.user)
    log_security_event(request, 'Admin changed own password', user=request.user)
    return Response({'message': 'Password changed. Please sign in again.'})
