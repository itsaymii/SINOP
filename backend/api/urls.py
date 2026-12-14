from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .admin_api import (
    AdminBroadcastHistoryView,
    AdminBudgetListView,
    AdminSecurityLogListView,
    AdminTransactionListView,
    AdminUserViewSet,
)
from .views import (
    AdminAccountViewSet,
    admin_change_own_password,
    AdminDefaultCategoryViewSet,
    AdminFeedbackViewSet,
    admin_broadcast_notification,
    submit_feedback,
    BillReminderViewSet,
    BudgetViewSet,
    CategoryViewSet,
    DashboardWidgetViewSet,
    FinancialAccountViewSet,
    IncomeSourceViewSet,
    NotificationViewSet,
    RecurringTransactionViewSet,
    SavingsGoalViewSet,
    TransactionViewSet,
    UserSettingsView,
    health_check,
    login,
    logout,
    me,
    password_reset_confirm,
    password_reset_request,
    register,
)

router = DefaultRouter()
router.register('accounts', FinancialAccountViewSet, basename='account')
router.register('categories', CategoryViewSet, basename='category')
router.register('transactions', TransactionViewSet, basename='transaction')
router.register('budgets', BudgetViewSet, basename='budget')
router.register('income-sources', IncomeSourceViewSet, basename='income-source')
router.register('bills', BillReminderViewSet, basename='bill')
router.register('goals', SavingsGoalViewSet, basename='goal')
router.register('notifications', NotificationViewSet, basename='notification')
router.register('recurring-transactions', RecurringTransactionViewSet, basename='recurring-transaction')
router.register('dashboard-widgets', DashboardWidgetViewSet, basename='dashboard-widget')
router.register('admin/users', AdminUserViewSet, basename='admin-user')
router.register('admin/accounts', AdminAccountViewSet, basename='admin-account')
router.register('admin/categories', AdminDefaultCategoryViewSet, basename='admin-category')
router.register('admin/feedback', AdminFeedbackViewSet, basename='admin-feedback')

urlpatterns = [
    path('health/', health_check, name='health-check'),
    path('auth/register/', register, name='register'),
    path('auth/login/', login, name='login'),
    path('auth/me/', me, name='me'),
    path('auth/logout/', logout, name='logout'),
    path('auth/password-reset/', password_reset_request, name='password-reset'),
    path('auth/password-reset/confirm/', password_reset_confirm, name='password-reset-confirm'),
    path('settings/', UserSettingsView.as_view(), name='user-settings'),
    path('admin/notifications/broadcast/', admin_broadcast_notification, name='admin-broadcast'),
    path('admin/notifications/history/', AdminBroadcastHistoryView.as_view(), name='admin-broadcast-history'),
    path('admin/transactions/', AdminTransactionListView.as_view(), name='admin-transactions'),
    path('admin/budgets/', AdminBudgetListView.as_view(), name='admin-budgets'),
    path('admin/logs/', AdminSecurityLogListView.as_view(), name='admin-logs'),
    path('admin/me/password/', admin_change_own_password, name='admin-own-password'),
    path('feedback/', submit_feedback, name='feedback'),
    path('', include(router.urls)),
]
