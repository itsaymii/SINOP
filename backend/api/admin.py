from django.contrib import admin
from django.contrib.auth import get_user_model
from django.contrib.auth.admin import UserAdmin

from .models import (
    BillReminder,
    BroadcastNotification,
    Budget,
    Category,
    DashboardWidget,
    Feedback,
    FinancialAccount,
    IncomeSource,
    Notification,
    RecurringTransaction,
    SavingsGoal,
    SecurityLog,
    Transaction,
    UserProfile,
    UserSettings,
)

User = get_user_model()


class SinopAdminSite(admin.AdminSite):
    site_header = 'Sinop Admin'
    site_title = 'Sinop Admin'
    index_title = 'Overview'

    def index(self, request, extra_context=None):
        extra_context = extra_context or {}
        members = User.objects.filter(is_staff=False)
        extra_context.update({
            'total_users': members.count(),
            'active_users': members.filter(is_active=True).count(),
            'total_accounts': FinancialAccount.objects.count(),
            'total_transactions': Transaction.objects.count(),
            'total_categories': Category.objects.filter(user__isnull=True).count(),
            'open_feedback': Feedback.objects.filter(status='unresolved').count(),
        })
        return super().index(request, extra_context=extra_context)


admin_site = SinopAdminSite(name='sinop_admin')


class UserProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'full_name', 'monthly_budget_goal', 'updated_at')
    search_fields = ('full_name', 'user__email', 'user__username')


class UserSettingsAdmin(admin.ModelAdmin):
    list_display = ('user', 'currency', 'dark_mode', 'two_factor_enabled', 'updated_at')
    search_fields = ('user__email', 'user__username')
    list_filter = ('currency', 'dark_mode', 'two_factor_enabled')


class FinancialAccountAdmin(admin.ModelAdmin):
    list_display = ('user', 'name', 'account_type', 'balance', 'currency', 'is_active', 'updated_at')
    search_fields = ('name', 'user__email', 'user__username')
    list_filter = ('account_type', 'currency', 'is_active')


class CategoryAdmin(admin.ModelAdmin):
    list_display = ('name', 'category_type', 'user', 'is_default', 'updated_at')
    search_fields = ('name', 'user__email', 'user__username')
    list_filter = ('category_type', 'is_default')


class RecurringTransactionAdmin(admin.ModelAdmin):
    list_display = ('user', 'title', 'account', 'category', 'amount', 'frequency', 'next_run_date', 'is_active')
    search_fields = ('title', 'user__email', 'user__username', 'account__name', 'category__name')
    list_filter = ('frequency', 'is_active')
    autocomplete_fields = ('account', 'category')


class TransactionAdmin(admin.ModelAdmin):
    list_display = ('user', 'account', 'transaction_type', 'amount', 'transaction_date', 'category', 'is_auto_generated')
    search_fields = ('account__name', 'category__name', 'user__email', 'user__username', 'notes')
    list_filter = ('transaction_type', 'transaction_date', 'is_auto_generated')
    autocomplete_fields = ('account', 'category', 'transfer_account', 'recurring_template')

    # Adding, changing or deleting a transaction here would skip the account
    # balance update that the app does, so this page is for reading only.
    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


class BudgetAdmin(admin.ModelAdmin):
    list_display = ('user', 'category', 'month', 'amount', 'alert_threshold')
    search_fields = ('category__name', 'user__email', 'user__username')
    list_filter = ('month',)


class IncomeSourceAdmin(admin.ModelAdmin):
    list_display = ('user', 'name', 'amount', 'frequency', 'next_payment_date', 'is_active')
    search_fields = ('name', 'user__email', 'user__username')
    list_filter = ('frequency', 'is_active')


class BillReminderAdmin(admin.ModelAdmin):
    list_display = ('user', 'title', 'amount', 'due_date', 'frequency', 'is_paid', 'is_active')
    search_fields = ('title', 'user__email', 'user__username')
    list_filter = ('frequency', 'is_paid', 'is_active')


class SavingsGoalAdmin(admin.ModelAdmin):
    list_display = ('user', 'name', 'target_amount', 'current_amount', 'target_date', 'updated_at')
    search_fields = ('name', 'user__email', 'user__username')
    list_filter = ('target_date',)


class NotificationAdmin(admin.ModelAdmin):
    list_display = ('user', 'title', 'notification_type', 'is_read', 'scheduled_for', 'created_at')
    search_fields = ('title', 'message', 'user__email', 'user__username')
    list_filter = ('notification_type', 'is_read')


class DashboardWidgetAdmin(admin.ModelAdmin):
    list_display = ('user', 'key', 'title', 'is_visible', 'display_order')
    search_fields = ('title', 'key', 'user__email', 'user__username')
    list_filter = ('is_visible',)


class FeedbackAdmin(admin.ModelAdmin):
    list_display = ('email', 'status', 'created_at')
    search_fields = ('email', 'message')
    list_filter = ('status',)


class SecurityLogAdmin(admin.ModelAdmin):
    list_display = ('title', 'user', 'ip_address', 'status', 'created_at')
    search_fields = ('title', 'user__email', 'ip_address')
    list_filter = ('status',)

    # The security log is a record, so nobody edits or deletes it here.
    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


class BroadcastNotificationAdmin(admin.ModelAdmin):
    list_display = ('title', 'notification_type', 'recipients_count', 'sent_by', 'created_at')
    search_fields = ('title', 'message')

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


admin_site.register(User, UserAdmin)
admin_site.register(Feedback, FeedbackAdmin)
admin_site.register(SecurityLog, SecurityLogAdmin)
admin_site.register(BroadcastNotification, BroadcastNotificationAdmin)
admin_site.register(UserProfile, UserProfileAdmin)
admin_site.register(UserSettings, UserSettingsAdmin)
admin_site.register(FinancialAccount, FinancialAccountAdmin)
admin_site.register(Category, CategoryAdmin)
admin_site.register(RecurringTransaction, RecurringTransactionAdmin)
admin_site.register(Transaction, TransactionAdmin)
admin_site.register(Budget, BudgetAdmin)
admin_site.register(IncomeSource, IncomeSourceAdmin)
admin_site.register(BillReminder, BillReminderAdmin)
admin_site.register(SavingsGoal, SavingsGoalAdmin)
admin_site.register(Notification, NotificationAdmin)
admin_site.register(DashboardWidget, DashboardWidgetAdmin)
