from datetime import timedelta
from decimal import Decimal, InvalidOperation

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction as db_transaction
from django.db.models import F, Q, Sum
from django.utils import timezone
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from rest_framework import serializers

from .models import (
    BillReminder,
    Budget,
    Category,
    DashboardWidget,
    Debt,
    FinancialAccount,
    Feedback,
    IncomeSource,
    Notification,
    Paluwagan,
    RecurringTransaction,
    SavingsGoal,
    SecurityLog,
    Transaction,
    UserProfile,
    UserSettings,
)
from .schedules import paluwagan_status
from .services import bootstrap_user_data, ensure_profile, ensure_settings

User = get_user_model()


def get_user_profile(user):
    try:
        return user.profile
    except UserProfile.DoesNotExist:
        return None


def get_user_settings(user):
    try:
        return user.settings
    except UserSettings.DoesNotExist:
        return None


def parse_decimal_value(value, field_name):
    if value in (None, ''):
        return None

    if isinstance(value, Decimal):
        return value

    cleaned = ''.join(character for character in str(value) if character.isdigit() or character == '.')
    if not cleaned:
        return None

    try:
        return Decimal(cleaned)
    except InvalidOperation as error:
        raise serializers.ValidationError(f'Enter a valid {field_name}.') from error


def parse_budget_goal(value):
    return parse_decimal_value(value, 'monthly budget goal')


def coded_error(code, message):
    """A validation error with a code the frontend can translate."""
    return serializers.ValidationError({'detail': message, 'code': code})


class PositiveAmountMixin:
    """Refuses zero or negative money.

    A negative expense would add money to an account, so the direction must
    always come from the transaction type and never from the amount's sign.
    """

    positive_amount_fields = ('amount',)

    def validate(self, attrs):
        attrs = super().validate(attrs)
        for field_name in self.positive_amount_fields:
            value = attrs.get(field_name)
            if value is not None and value <= 0:
                raise coded_error('amount_not_positive', 'Enter an amount greater than zero.')
        return attrs


def check_category_type(serializer, attrs):
    """An expense needs an expense category, and income an income category."""
    if 'category' not in attrs and 'transaction_type' not in attrs:
        return
    category = attrs.get('category', getattr(serializer.instance, 'category', None))
    transaction_type = attrs.get('transaction_type', getattr(serializer.instance, 'transaction_type', None))
    if category and transaction_type != 'transfer' and category.category_type != transaction_type:
        raise coded_error('category_type_mismatch', 'Choose a category that matches the transaction type.')


# About 750 KB of photo once decoded. The app shrinks photos well below this before sending them.
MAX_RECEIPT_LENGTH = 1_000_000


def is_liability_account(account):
    return account.account_type in {'credit', 'loan'}


def apply_account_flow(account, amount, direction):
    amount = Decimal(amount)
    multiplier = Decimal('-1') if is_liability_account(account) else Decimal('1')

    if direction == 'outflow':
        multiplier *= Decimal('-1')

    # Update the row in the database itself, so two changes to the same account
    # (for example undoing and redoing an edited transaction) never overwrite
    # each other through a stale copy of the account.
    type(account).objects.filter(pk=account.pk).update(
        balance=F('balance') + (amount * multiplier),
        updated_at=timezone.now(),
    )
    account.refresh_from_db(fields=['balance', 'updated_at'])


def apply_transaction_effect(instance):
    if instance.transaction_type == 'income':
        apply_account_flow(instance.account, instance.amount, 'inflow')
        return

    if instance.transaction_type == 'expense':
        apply_account_flow(instance.account, instance.amount, 'outflow')
        return

    if instance.transaction_type == 'transfer':
        apply_account_flow(instance.account, instance.amount, 'outflow')
        apply_account_flow(instance.transfer_account, instance.amount, 'inflow')


def reverse_transaction_effect(instance):
    if instance.transaction_type == 'income':
        apply_account_flow(instance.account, instance.amount, 'outflow')
        return

    if instance.transaction_type == 'expense':
        apply_account_flow(instance.account, instance.amount, 'inflow')
        return

    if instance.transaction_type == 'transfer':
        apply_account_flow(instance.account, instance.amount, 'inflow')
        apply_account_flow(instance.transfer_account, instance.amount, 'outflow')


class UserScopedRelationsMixin:
    """Lets related fields accept only objects that belong to the signed-in user.

    Without this, a user could send the ID of someone else's account or category
    and then see its name in the response. 'own' fields take only the user's own
    rows; 'own_or_default' fields also take shared default categories.
    """

    user_scoped_fields = {}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        if not user or not user.is_authenticated:
            return

        for field_name, scope in self.user_scoped_fields.items():
            field = self.fields.get(field_name)
            if field is None or field.read_only or getattr(field, 'queryset', None) is None:
                continue
            model = field.queryset.model
            if scope == 'own_or_default':
                field.queryset = model.objects.filter(Q(user=user) | Q(user__isnull=True))
            else:
                field.queryset = model.objects.filter(user=user)


class UserSerializer(serializers.ModelSerializer):
    is_staff = serializers.BooleanField()
    is_superuser = serializers.BooleanField(read_only=True)
    full_name = serializers.SerializerMethodField()
    monthly_budget_goal = serializers.SerializerMethodField()
    settings = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'email', 'full_name', 'monthly_budget_goal', 'settings', 'is_staff', 'is_superuser', 'date_joined']

    def get_full_name(self, user):
        profile = get_user_profile(user)
        return profile.full_name if profile else ''

    def get_monthly_budget_goal(self, user):
        profile = get_user_profile(user)
        budget_goal = profile.monthly_budget_goal if profile else None
        return str(budget_goal) if budget_goal is not None else None

    def get_settings(self, user):
        settings = get_user_settings(user)
        if not settings:
            return None
        return UserSettingsSerializer(settings).data


class RegisterSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=255)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    monthly_budget_goal = serializers.CharField(required=False, allow_blank=True)

    def validate_email(self, value):
        normalized_email = value.strip().lower()
        if User.objects.filter(email__iexact=normalized_email).exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return normalized_email

    def validate_password(self, value):
        validate_password(value)
        return value

    def validate_monthly_budget_goal(self, value):
        return parse_budget_goal(value)

    def create(self, validated_data):
        full_name = validated_data['full_name'].strip()
        email = validated_data['email']
        password = validated_data['password']
        monthly_budget_goal = validated_data.get('monthly_budget_goal')

        user = User.objects.create_user(
            username=email,
            email=email,
            password=password,
        )
        profile = bootstrap_user_data(user, full_name)
        profile.monthly_budget_goal = monthly_budget_goal
        profile.save(update_fields=['monthly_budget_goal', 'updated_at'])
        return user


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_email(self, value):
        return value.strip().lower()


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()
    language = serializers.ChoiceField(choices=['tl', 'en'], required=False)

    def validate_email(self, value):
        return value.strip().lower()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True, trim_whitespace=False)

    default_error_messages = {
        'invalid_link': 'This reset link is invalid or has expired. Please ask for a new one.',
    }

    def validate(self, attrs):
        try:
            user_id = force_str(urlsafe_base64_decode(attrs['uid']))
            user = User.objects.get(pk=user_id, is_active=True, is_staff=False)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            self.fail('invalid_link')

        if not default_token_generator.check_token(user, attrs['token']):
            self.fail('invalid_link')

        try:
            validate_password(attrs['new_password'], user)
        except DjangoValidationError as error:
            raise serializers.ValidationError({'new_password': list(error.messages)})

        attrs['user'] = user
        return attrs

    def save(self, **kwargs):
        user = self.validated_data['user']
        user.set_password(self.validated_data['new_password'])
        user.save(update_fields=['password'])
        return user


class ProfileUpdateSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=255, required=False)
    monthly_budget_goal = serializers.CharField(required=False, allow_blank=True)

    def validate_monthly_budget_goal(self, value):
        return parse_budget_goal(value)

    def update(self, instance, validated_data):
        profile = ensure_profile(instance, validated_data.get('full_name', ''))

        if 'full_name' in validated_data:
            profile.full_name = validated_data['full_name'].strip()

        if 'monthly_budget_goal' in validated_data:
            profile.monthly_budget_goal = validated_data['monthly_budget_goal']

        profile.save(update_fields=['full_name', 'monthly_budget_goal', 'updated_at'])
        return instance


class UserSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserSettings
        fields = ['dark_mode', 'currency', 'locale', 'two_factor_enabled', 'pay_schedule', 'onboarding_completed']


class DashboardWidgetSerializer(serializers.ModelSerializer):
    class Meta:
        model = DashboardWidget
        fields = ['id', 'key', 'title', 'is_visible', 'display_order']


class FinancialAccountSerializer(serializers.ModelSerializer):
    class Meta:
        model = FinancialAccount
        fields = [
            'id',
            'name',
            'account_type',
            'balance',
            'currency',
            'institution',
            'is_active',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['created_at', 'updated_at']


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'name', 'category_type', 'color', 'icon', 'is_default', 'created_at', 'updated_at']
        read_only_fields = ['is_default', 'created_at', 'updated_at']

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if 'name' not in attrs and 'category_type' not in attrs:
            return attrs
        name = attrs.get('name', getattr(self.instance, 'name', ''))
        category_type = attrs.get('category_type', getattr(self.instance, 'category_type', 'expense'))
        duplicates = Category.objects.filter(
            user=self.context['request'].user, name__iexact=name, category_type=category_type
        )
        if self.instance:
            duplicates = duplicates.exclude(pk=self.instance.pk)
        if duplicates.exists():
            raise coded_error('duplicate_category', 'You already have a category with this name and type.')
        return attrs


class RecurringTransactionSerializer(PositiveAmountMixin, UserScopedRelationsMixin, serializers.ModelSerializer):
    user_scoped_fields = {'account': 'own', 'category': 'own_or_default'}

    class Meta:
        model = RecurringTransaction
        fields = [
            'id',
            'account',
            'category',
            'title',
            'amount',
            'transaction_type',
            'frequency',
            'start_date',
            'next_run_date',
            'notes',
            'is_active',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['created_at', 'updated_at']
        extra_kwargs = {'next_run_date': {'required': False}}

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if self.instance is None and not attrs.get('next_run_date'):
            attrs['next_run_date'] = attrs['start_date']
        check_category_type(self, attrs)
        return attrs


class TransactionSerializer(PositiveAmountMixin, UserScopedRelationsMixin, serializers.ModelSerializer):
    user_scoped_fields = {
        'account': 'own',
        'transfer_account': 'own',
        'category': 'own_or_default',
        'recurring_template': 'own',
    }

    account_name = serializers.CharField(source='account.name', read_only=True)
    transfer_account_name = serializers.CharField(source='transfer_account.name', read_only=True)
    category_name = serializers.CharField(source='category.name', read_only=True)
    category_color = serializers.CharField(source='category.color', read_only=True)
    # The photo itself is large, so lists only say whether there is one.
    # GET /api/transactions/<id>/receipt/ returns the photo.
    receipt = serializers.CharField(write_only=True, required=False, allow_blank=True)
    has_receipt = serializers.SerializerMethodField()

    class Meta:
        model = Transaction
        fields = [
            'id',
            'account',
            'account_name',
            'transfer_account',
            'transfer_account_name',
            'category',
            'category_name',
            'category_color',
            'recurring_template',
            'amount',
            'transaction_type',
            'transaction_date',
            'notes',
            'receipt',
            'has_receipt',
            'is_auto_generated',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['is_auto_generated', 'created_at', 'updated_at']

    def get_has_receipt(self, transaction):
        return bool(transaction.receipt)

    @staticmethod
    def check_receipt(value):
        # Checked in validate() so the error code reaches the app at the top level.
        if not value:
            return ''
        allowed = ('data:image/jpeg;base64,', 'data:image/png;base64,', 'data:image/webp;base64,')
        if not value.startswith(allowed):
            raise coded_error('receipt_invalid', 'The receipt must be a JPEG, PNG or WebP photo.')
        if len(value) > MAX_RECEIPT_LENGTH:
            raise coded_error('receipt_too_large', 'The receipt photo is too large.')
        return value

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if 'receipt' in attrs:
            attrs['receipt'] = self.check_receipt(attrs['receipt'])
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        instance = getattr(self, 'instance', None)

        account = attrs.get('account', getattr(instance, 'account', None))
        transfer_account = attrs.get('transfer_account', getattr(instance, 'transfer_account', None))
        category = attrs.get('category', getattr(instance, 'category', None))
        transaction_type = attrs.get('transaction_type', getattr(instance, 'transaction_type', None))

        if account and user and account.user_id != user.id:
            raise serializers.ValidationError({'account': 'You can only use your own account.'})

        if transfer_account and user and transfer_account.user_id != user.id:
            raise serializers.ValidationError({'transfer_account': 'You can only transfer to your own account.'})

        if category and getattr(category, 'user_id', None) not in (None, user.id if user else None):
            raise serializers.ValidationError({'category': 'You can only use your own category.'})

        if transaction_type == 'transfer':
            if not transfer_account:
                raise serializers.ValidationError({'transfer_account': 'Select a destination account for transfers.'})

            if account and transfer_account and account.id == transfer_account.id:
                raise serializers.ValidationError({'transfer_account': 'Source and destination accounts must be different.'})

            attrs['category'] = None
        else:
            attrs['transfer_account'] = None
            check_category_type(self, attrs)

        return attrs

    @db_transaction.atomic
    def create(self, validated_data):
        instance = super().create(validated_data)
        apply_transaction_effect(instance)
        return instance

    @db_transaction.atomic
    def update(self, instance, validated_data):
        reverse_transaction_effect(instance)

        for attribute, value in validated_data.items():
            setattr(instance, attribute, value)

        instance.save()
        apply_transaction_effect(instance)
        return instance


class BudgetSerializer(PositiveAmountMixin, UserScopedRelationsMixin, serializers.ModelSerializer):
    user_scoped_fields = {'category': 'own_or_default'}

    category_name = serializers.CharField(source='category.name', read_only=True)
    category_color = serializers.CharField(source='category.color', read_only=True)
    spent = serializers.SerializerMethodField()

    class Meta:
        model = Budget
        fields = [
            'id',
            'category',
            'category_name',
            'category_color',
            'month',
            'amount',
            'alert_threshold',
            'spent',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['created_at', 'updated_at']

    def validate_month(self, value):
        # A budget covers a whole month, so it is always stored on the 1st.
        return value.replace(day=1)

    def validate(self, attrs):
        attrs = super().validate(attrs)
        duplicates = Budget.objects.filter(
            user=self.context['request'].user,
            category=attrs.get('category', getattr(self.instance, 'category', None)),
            month=attrs.get('month', getattr(self.instance, 'month', None)),
        )
        if self.instance:
            duplicates = duplicates.exclude(pk=self.instance.pk)
        if duplicates.exists():
            raise coded_error('duplicate_budget', 'You already have a budget for this category and month.')
        return attrs

    def get_spent(self, budget):
        month_start = budget.month.replace(day=1)
        next_month = (month_start.replace(day=28) + timedelta(days=4)).replace(day=1)
        total = Transaction.objects.filter(
            user=budget.user,
            category=budget.category,
            transaction_type='expense',
            transaction_date__gte=month_start,
            transaction_date__lt=next_month,
        ).aggregate(total=Sum('amount'))['total']
        return str(Decimal(total or 0).quantize(Decimal('0.01')))


class IncomeSourceSerializer(PositiveAmountMixin, UserScopedRelationsMixin, serializers.ModelSerializer):
    user_scoped_fields = {'account': 'own'}

    account_name = serializers.CharField(source='account.name', read_only=True)

    class Meta:
        model = IncomeSource
        fields = [
            'id',
            'name',
            'account',
            'account_name',
            'amount',
            'frequency',
            'next_payment_date',
            'is_active',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['created_at', 'updated_at']


class BillReminderSerializer(PositiveAmountMixin, UserScopedRelationsMixin, serializers.ModelSerializer):
    user_scoped_fields = {'account': 'own', 'category': 'own_or_default'}

    account_name = serializers.CharField(source='account.name', read_only=True)
    category_name = serializers.CharField(source='category.name', read_only=True)

    class Meta:
        model = BillReminder
        fields = [
            'id',
            'title',
            'amount',
            'account',
            'account_name',
            'category',
            'category_name',
            'due_date',
            'frequency',
            'reminder_days_before',
            'is_paid',
            'is_active',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['created_at', 'updated_at']


class SavingsGoalSerializer(PositiveAmountMixin, serializers.ModelSerializer):
    # The saved amount may be zero (a new goal), but never negative.
    positive_amount_fields = ('target_amount',)

    progress_percentage = serializers.SerializerMethodField()

    class Meta:
        model = SavingsGoal
        fields = [
            'id',
            'name',
            'target_amount',
            'current_amount',
            'target_date',
            'color',
            'progress_percentage',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['created_at', 'updated_at']

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if attrs.get('current_amount') is not None and attrs['current_amount'] < 0:
            raise coded_error('amount_negative', 'The saved amount cannot be negative.')
        return attrs

    def get_progress_percentage(self, goal):
        if not goal.target_amount:
            return 0
        return min(round((goal.current_amount / goal.target_amount) * 100, 2), 100)


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ['id', 'title', 'message', 'notification_type', 'is_read', 'scheduled_for', 'created_at']
        read_only_fields = ['created_at']

from django.db.models import Count

class AdminTransactionSerializer(serializers.ModelSerializer):
    user = serializers.SerializerMethodField()
    type = serializers.CharField(source='transaction_type', read_only=True)
    category = serializers.SerializerMethodField()
    date = serializers.DateField(source='transaction_date', read_only=True)

    class Meta:
        model = Transaction
        fields = ['id', 'user', 'type', 'category', 'amount', 'date']

    def get_user(self, obj):
        return obj.user.profile.full_name if hasattr(obj.user, 'profile') and obj.user.profile.full_name else obj.user.email

    def get_category(self, obj):
        return obj.category.name if obj.category else 'Uncategorized'


class AdminCategorySerializer(serializers.ModelSerializer):
    """Shared default categories that every user can pick. Managed by the admin."""

    total = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ['id', 'name', 'category_type', 'color', 'icon', 'total']
        read_only_fields = ['total']

    def get_total(self, obj):
        return obj.transactions.count()

    def validate(self, attrs):
        name = attrs.get('name', getattr(self.instance, 'name', '')).strip()
        category_type = attrs.get('category_type', getattr(self.instance, 'category_type', 'expense'))
        duplicates = Category.objects.filter(user__isnull=True, name__iexact=name, category_type=category_type)
        if self.instance:
            duplicates = duplicates.exclude(pk=self.instance.pk)
        if duplicates.exists():
            raise serializers.ValidationError({'name': 'A default category with this name and type already exists.'})
        attrs['name'] = name
        return attrs


class AdminBroadcastSerializer(serializers.Serializer):
    notification_type = serializers.ChoiceField(choices=['system', 'security', 'budget'])
    title = serializers.CharField(max_length=255)
    message = serializers.CharField(max_length=2000)


class FeedbackCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Feedback
        fields = ['email', 'message']

    def validate_message(self, value):
        value = value.strip()
        if len(value) < 5:
            raise serializers.ValidationError('Please write a little more.')
        if len(value) > 2000:
            raise serializers.ValidationError('Please keep it under 2,000 characters.')
        return value


class AdminBudgetSerializer(serializers.ModelSerializer):
    category = serializers.CharField(source='category.name', read_only=True)
    limit = serializers.DecimalField(source='amount', max_digits=12, decimal_places=2, read_only=True)
    spent = serializers.SerializerMethodField()

    class Meta:
        model = Budget
        fields = ['id', 'category', 'limit', 'spent']

    def get_spent(self, obj):
        from django.db.models import Sum
        from django.db.models.functions import Coalesce
        
        spent = Transaction.objects.filter(
            user=obj.user,
            category=obj.category,
            transaction_type='expense',
            transaction_date__month=obj.month.month,
            transaction_date__year=obj.month.year
        ).aggregate(total=Coalesce(Sum('amount'), Decimal('0.00')))['total']
        return str(spent)


class FeedbackSerializer(serializers.ModelSerializer):
    user = serializers.SerializerMethodField()
    
    class Meta:
        model = Feedback
        fields = ['id', 'user', 'email', 'message', 'status', 'created_at']
    
    def get_user(self, obj):
        if obj.user and hasattr(obj.user, 'profile'):
            return obj.user.profile.full_name or 'Guest'
        return 'Guest'


class SecurityLogSerializer(serializers.ModelSerializer):
    user = serializers.SerializerMethodField()
    time = serializers.SerializerMethodField()
    
    class Meta:
        model = SecurityLog
        fields = ['id', 'title', 'user', 'ip_address', 'time', 'status']
        
    def get_user(self, obj):
        return obj.user.email if obj.user else 'System'
        
    def get_time(self, obj):
        return timezone.localtime(obj.created_at).strftime('%b %d, %Y %I:%M %p')


def check_new_password(password, user=None):
    try:
        validate_password(password, user=user)
    except DjangoValidationError as error:
        raise serializers.ValidationError(list(error.messages)) from error
    return password


class AdminAccountSerializer(serializers.ModelSerializer):
    """An admin account as the superuser sees it in the admin dashboard."""

    full_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'email', 'full_name', 'is_active', 'is_superuser', 'last_login', 'date_joined']
        read_only_fields = ['id', 'email', 'full_name', 'is_superuser', 'last_login', 'date_joined']

    def get_full_name(self, user):
        profile = get_user_profile(user)
        return profile.full_name if profile else ''


class AdminAccountCreateSerializer(serializers.Serializer):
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


class AdminSetPasswordSerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_password(self, value):
        return check_new_password(value, self.context.get('target_user'))


class OwnPasswordChangeSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True, trim_whitespace=False)
    new_password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_current_password(self, value):
        if not self.context['request'].user.check_password(value):
            raise serializers.ValidationError('Your current password is not correct.')
        return value

    def validate_new_password(self, value):
        return check_new_password(value, self.context['request'].user)



class DebtSerializer(PositiveAmountMixin, serializers.ModelSerializer):
    remaining = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    is_settled = serializers.BooleanField(read_only=True)

    class Meta:
        model = Debt
        fields = [
            'id', 'person_name', 'direction', 'amount', 'paid_amount', 'remaining', 'is_settled',
            'due_date', 'notes', 'created_at', 'updated_at',
        ]
        read_only_fields = ['created_at', 'updated_at']

    def validate(self, attrs):
        attrs = super().validate(attrs)
        amount = attrs.get('amount', getattr(self.instance, 'amount', None))
        paid = attrs.get('paid_amount', getattr(self.instance, 'paid_amount', Decimal('0')))
        if paid is not None and paid < 0:
            raise coded_error('amount_negative', 'The paid amount cannot be negative.')
        if amount is not None and paid is not None and paid > amount:
            raise coded_error('paid_over_total', 'The paid amount cannot be more than the total.')
        return attrs


class PaluwaganSerializer(PositiveAmountMixin, serializers.ModelSerializer):
    positive_amount_fields = ('contribution_amount',)
    status = serializers.SerializerMethodField()

    class Meta:
        model = Paluwagan
        fields = [
            'id', 'name', 'contribution_amount', 'frequency', 'start_date', 'members', 'my_position',
            'paid_rounds', 'status', 'created_at', 'updated_at',
        ]
        read_only_fields = ['paid_rounds', 'created_at', 'updated_at']

    @staticmethod
    def clean_members(value):
        if not isinstance(value, list):
            raise coded_error('members_invalid', 'List the members by name.')
        names = [str(name).strip()[:100] for name in value if str(name).strip()]
        if len(names) < 2:
            raise coded_error('members_too_few', 'A paluwagan needs at least 2 members.')
        if len(names) > 60:
            raise coded_error('members_too_many', 'A paluwagan can have at most 60 members.')
        return names

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if 'members' in attrs:
            attrs['members'] = self.clean_members(attrs['members'])
        members = attrs.get('members', getattr(self.instance, 'members', []))
        position = attrs.get('my_position', getattr(self.instance, 'my_position', None))
        if position is not None and not 1 <= position <= len(members):
            raise coded_error('position_invalid', 'Your turn must be one of the rounds.')
        return attrs

    def get_status(self, group):
        return paluwagan_status(group, timezone.localdate())


# Categories for a new user who has none, in the words most Filipino households use.
STARTER_CATEGORIES = [
    ('Pagkain', 'expense', '#f97316'),
    ('Grocery', 'expense', '#16a34a'),
    ('Pamasahe', 'expense', '#0ea5e9'),
    ('Bills at kuryente', 'expense', '#eab308'),
    ('Load at internet', 'expense', '#8b5cf6'),
    ('Upa', 'expense', '#64748b'),
    ('Kalusugan', 'expense', '#e11d48'),
    ('Padala sa pamilya', 'expense', '#14b8a6'),
    ('Libangan', 'expense', '#ec4899'),
    ('Iba pa', 'expense', '#94a3b8'),
    ('Sahod', 'income', '#059669'),
    ('Sideline', 'income', '#0891b2'),
    ('Padala o regalo', 'income', '#a855f7'),
]


def add_starter_categories(user):
    """Gives a new user a few categories, unless they or the admin already made some."""
    if Category.objects.filter(Q(user=user) | Q(user__isnull=True)).exists():
        return
    Category.objects.bulk_create(
        [Category(user=user, name=name, category_type=kind, color=color) for name, kind, color in STARTER_CATEGORIES]
    )


class OnboardingAccountSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=255)
    account_type = serializers.ChoiceField(choices=FinancialAccount.ACCOUNT_TYPE_CHOICES)
    institution = serializers.CharField(max_length=255, required=False, allow_blank=True)
    balance = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal('0'), required=False)


class OnboardingSerializer(serializers.Serializer):
    """First-run setup: the user's accounts, pay and pay schedule in one step."""

    skip = serializers.BooleanField(required=False, default=False)
    accounts = OnboardingAccountSerializer(many=True, required=False)
    monthly_income = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=Decimal('0'), required=False, allow_null=True
    )
    pay_schedule = serializers.ChoiceField(choices=UserSettings.PAY_SCHEDULE_CHOICES, required=False)
    monthly_budget_goal = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=Decimal('0'), required=False, allow_null=True
    )

    def validate(self, attrs):
        if len(attrs.get('accounts', [])) > 10:
            raise coded_error('too_many_accounts', 'Add at most 10 accounts here. You can add more later.')
        return attrs

    @db_transaction.atomic
    def save(self, user):
        data = self.validated_data
        settings = ensure_settings(user)
        add_starter_categories(user)
        if not data.get('skip'):
            created = []
            for account in data.get('accounts', []):
                created.append(
                    FinancialAccount.objects.create(
                        user=user,
                        name=account['name'],
                        account_type=account['account_type'],
                        institution=account.get('institution', ''),
                        balance=account.get('balance') or Decimal('0'),
                    )
                )
            income = data.get('monthly_income')
            if income:
                IncomeSource.objects.create(
                    user=user,
                    account=created[0] if created else None,
                    name='Sahod',
                    amount=income,
                    frequency='monthly',
                )
            if data.get('pay_schedule'):
                settings.pay_schedule = data['pay_schedule']
            if data.get('monthly_budget_goal') is not None:
                profile = ensure_profile(user)
                profile.monthly_budget_goal = data['monthly_budget_goal']
                profile.save(update_fields=['monthly_budget_goal', 'updated_at'])
        settings.onboarding_completed = True
        settings.save()
        return settings


class DeleteAccountSerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        if not self.context['request'].user.check_password(attrs['password']):
            raise coded_error('wrong_password', 'Your password is not correct.')
        return attrs
