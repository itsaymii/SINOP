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
    FinancialAccount,
    Feedback,
    IncomeSource,
    Notification,
    RecurringTransaction,
    SavingsGoal,
    SecurityLog,
    Transaction,
    UserProfile,
    UserSettings,
)
from .services import bootstrap_user_data, ensure_profile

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
        fields = ['dark_mode', 'currency', 'locale', 'two_factor_enabled']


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


class RecurringTransactionSerializer(UserScopedRelationsMixin, serializers.ModelSerializer):
    user_scoped_fields = {'account': 'own', 'category': 'own_or_default'}

    account_name = serializers.CharField(source='account.name', read_only=True)
    category_name = serializers.CharField(source='category.name', read_only=True, default=None)

    class Meta:
        model = RecurringTransaction
        fields = [
            'id',
            'account',
            'account_name',
            'category',
            'category_name',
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
        if attrs.get('amount') is not None and attrs['amount'] <= 0:
            raise serializers.ValidationError({'amount': 'Enter an amount greater than zero.'})
        return attrs


class TransactionSerializer(UserScopedRelationsMixin, serializers.ModelSerializer):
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
            'is_auto_generated',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['is_auto_generated', 'created_at', 'updated_at']

    def validate(self, attrs):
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

        if attrs.get('amount') is not None and attrs['amount'] <= 0:
            raise serializers.ValidationError({'amount': 'Enter an amount greater than zero.'})

        # An expense needs an expense category and income an income category, so totals stay right.
        category_changed = 'category' in attrs or 'transaction_type' in attrs
        if category and category_changed and transaction_type in ('income', 'expense') and category.category_type != transaction_type:
            raise serializers.ValidationError({'category': 'Pick a category of the same type as the transaction.'})

        if transaction_type == 'transfer':
            if not transfer_account:
                raise serializers.ValidationError({'transfer_account': 'Select a destination account for transfers.'})

            if account and transfer_account and account.id == transfer_account.id:
                raise serializers.ValidationError({'transfer_account': 'Source and destination accounts must be different.'})

            attrs['category'] = None
        else:
            attrs['transfer_account'] = None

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


class BudgetSerializer(UserScopedRelationsMixin, serializers.ModelSerializer):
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
        category = attrs.get('category', getattr(self.instance, 'category', None))
        month = attrs.get('month', getattr(self.instance, 'month', None))
        amount = attrs.get('amount')
        if amount is not None and amount <= 0:
            raise serializers.ValidationError({'amount': 'Enter an amount greater than zero.'})
        if category is not None and category.category_type != 'expense':
            raise serializers.ValidationError({'category': 'Budgets are for expense categories.'})
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        if user is not None and category is not None and month is not None:
            duplicates = Budget.objects.filter(user=user, category=category, month=month)
            if self.instance is not None:
                duplicates = duplicates.exclude(pk=self.instance.pk)
            if duplicates.exists():
                raise serializers.ValidationError({'category': 'This category already has a budget for that month.'})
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


class IncomeSourceSerializer(UserScopedRelationsMixin, serializers.ModelSerializer):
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


class BillReminderSerializer(UserScopedRelationsMixin, serializers.ModelSerializer):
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


class GoalContributionSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=12, decimal_places=2)

    def validate_amount(self, value):
        if value == 0:
            raise serializers.ValidationError('Enter an amount other than zero.')
        return value


class SavingsGoalSerializer(serializers.ModelSerializer):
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
    budgets = serializers.SerializerMethodField()
    recurring = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ['id', 'name', 'category_type', 'color', 'icon', 'total', 'budgets', 'recurring']
        read_only_fields = ['total', 'budgets', 'recurring']

    def get_total(self, obj):
        value = getattr(obj, 'transaction_total', None)
        return obj.transactions.count() if value is None else value

    def get_budgets(self, obj):
        value = getattr(obj, 'budget_total', None)
        return obj.budgets.count() if value is None else value

    def get_recurring(self, obj):
        value = getattr(obj, 'recurring_total', None)
        return obj.recurring_transactions.count() if value is None else value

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
        # An empty name means the message came from a visitor who was not signed in.
        if obj.user and hasattr(obj.user, 'profile'):
            return obj.user.profile.full_name or obj.user.email
        return obj.user.email if obj.user else ''


class SecurityLogSerializer(serializers.ModelSerializer):
    user = serializers.SerializerMethodField()
    time = serializers.SerializerMethodField()
    
    class Meta:
        model = SecurityLog
        fields = ['id', 'title', 'user', 'ip_address', 'time', 'status']
        
    def get_user(self, obj):
        return obj.user.email if obj.user else 'System'
        
    def get_time(self, obj):
        return obj.created_at.strftime('%b %d, %Y %I:%M %p')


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
