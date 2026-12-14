from datetime import date, timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db.models import Count, DecimalField, Q, Sum, Value
from django.db.models.functions import Coalesce, TruncMonth
from api.authentication import ExpiringTokenAuthentication
from rest_framework.permissions import IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from api.models import (
    BillReminder,
    Budget,
    Category,
    DashboardWidget,
    FinancialAccount,
    Feedback,
    IncomeSource,
    Notification,
    SavingsGoal,
    SecurityLog,
    Transaction,
)
from api.serializers import (
    BillReminderSerializer,
    CategorySerializer,
    DashboardWidgetSerializer,
    FinancialAccountSerializer,
    IncomeSourceSerializer,
    NotificationSerializer,
    SavingsGoalSerializer,
    TransactionSerializer,
    UserSerializer,
)
from api.admin_api import AdminSecurityLogRowSerializer, active_cutoff, recent_activity_filter
from api.automation import process_due_items
from api.services import bootstrap_user_data, first_day_of_month

User = get_user_model()


class DashboardSummaryView(APIView):
    authentication_classes = [ExpiringTokenAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        bootstrap_user_data(user)
        process_due_items(user)
        today = date.today()
        month_start = first_day_of_month(today)
        next_month = (month_start.replace(day=28) + timedelta(days=4)).replace(day=1)

        accounts = FinancialAccount.objects.filter(user=user, is_active=True)
        transactions = Transaction.objects.filter(user=user)
        monthly_transactions = transactions.filter(transaction_date__gte=month_start, transaction_date__lt=next_month)
        budgets = Budget.objects.filter(user=user, month=month_start).select_related('category')
        goals = SavingsGoal.objects.filter(user=user)
        bills = BillReminder.objects.filter(user=user, is_active=True).order_by('due_date')[:5]
        notifications = Notification.objects.filter(user=user).order_by('-created_at')[:5]
        widgets = DashboardWidget.objects.filter(user=user)
        income_sources = IncomeSource.objects.filter(user=user, is_active=True)

        total_balance = sum(
            (
                account.balance * Decimal('-1')
                if account.account_type in {'credit', 'loan'}
                else account.balance
            )
            for account in accounts
        )
        monthly_income = monthly_transactions.filter(transaction_type='income').aggregate(
            total=Coalesce(Sum('amount'), Decimal('0.00'))
        )['total']
        monthly_expenses = monthly_transactions.filter(transaction_type='expense').aggregate(
            total=Coalesce(Sum('amount'), Decimal('0.00'))
        )['total']
        monthly_savings = monthly_income - monthly_expenses
        previous_start = (month_start - timedelta(days=1)).replace(day=1)
        previous_transactions = transactions.filter(transaction_date__gte=previous_start, transaction_date__lt=month_start)
        previous_income = previous_transactions.filter(transaction_type='income').aggregate(
            total=Coalesce(Sum('amount'), Decimal('0.00'))
        )['total']
        previous_expenses = previous_transactions.filter(transaction_type='expense').aggregate(
            total=Coalesce(Sum('amount'), Decimal('0.00'))
        )['total']
        profile = getattr(user, 'profile', None)
        assets_total = sum((account.balance for account in accounts if account.account_type not in {'credit', 'loan'}), Decimal('0.00'))
        liabilities_total = sum((account.balance for account in accounts if account.account_type in {'credit', 'loan'}), Decimal('0.00'))

        category_breakdown = (
            monthly_transactions.filter(transaction_type='expense', category__isnull=False)
            .values('category__name', 'category__color')
            .annotate(total=Coalesce(Sum('amount'), Decimal('0.00')))
            .order_by('-total')
        )

        spending_trend = (
            transactions.filter(transaction_type='expense')
            .annotate(month=TruncMonth('transaction_date'))
            .values('month')
            .annotate(total=Coalesce(Sum('amount'), Decimal('0.00')))
            .order_by('month')
        )

        budget_progress = []
        for budget in budgets:
            spent = monthly_transactions.filter(transaction_type='expense', category=budget.category).aggregate(
                total=Coalesce(Sum('amount'), Decimal('0.00'))
            )['total']
            progress = float((spent / budget.amount) * 100) if budget.amount else 0
            status_label = 'on-track'
            if progress >= 100:
                status_label = 'exceeded'
            elif progress >= budget.alert_threshold:
                status_label = 'nearing-limit'
            budget_progress.append(
                {
                    'id': budget.id,
                    'category': budget.category.name,
                    'color': budget.category.color,
                    'budget_amount': str(budget.amount),
                    'spent_amount': str(spent),
                    'progress_percentage': round(progress, 2),
                    'status': status_label,
                }
            )

        return Response(
            {
                'summary': {
                    'total_balance': str(total_balance),
                    'monthly_income': str(monthly_income),
                    'monthly_expenses': str(monthly_expenses),
                    'monthly_savings': str(monthly_savings),
                    'previous_income': str(previous_income),
                    'previous_expenses': str(previous_expenses),
                    'assets_total': str(assets_total),
                    'liabilities_total': str(liabilities_total),
                    'monthly_budget_goal': str(profile.monthly_budget_goal) if profile and profile.monthly_budget_goal is not None else None,
                    'month': month_start.strftime('%Y-%m'),
                    'transaction_count': monthly_transactions.count(),
                },
                'recent_transactions': TransactionSerializer(transactions[:8], many=True).data,
                'transactions': TransactionSerializer(transactions[:50], many=True).data,
                'accounts': FinancialAccountSerializer(accounts, many=True).data,
                'categories': CategorySerializer(Category.objects.filter(Q(user=user) | Q(user__isnull=True)), many=True).data,
                'budgets': budget_progress,
                'goals': SavingsGoalSerializer(goals, many=True).data,
                'bills': BillReminderSerializer(bills, many=True).data,
                'income_sources': IncomeSourceSerializer(income_sources, many=True).data,
                'notifications': NotificationSerializer(notifications, many=True).data,
                'widgets': DashboardWidgetSerializer(widgets, many=True).data,
                'analytics': {
                    'expenses_by_category': [
                        {
                            'category': item['category__name'],
                            'color': item['category__color'],
                            'total': str(item['total']),
                        }
                        for item in category_breakdown
                    ],
                    'spending_over_time': [
                        {
                            'month': item['month'].strftime('%b %Y') if item['month'] else '',
                            'month_key': item['month'].strftime('%Y-%m') if item['month'] else '',
                            'total': str(item['total']),
                        }
                        for item in spending_trend
                    ],
                    'monthly_comparison': [
                        {'label': 'Income', 'value': str(monthly_income)},
                        {'label': 'Expenses', 'value': str(monthly_expenses)},
                        {'label': 'Savings', 'value': str(monthly_savings)},
                    ],
                },
            }
        )


def money(value):
    return str((value or Decimal('0')).quantize(Decimal('0.01')))


def month_starts(count, today=None):
    """The first day of each of the last `count` months, oldest first, this month last."""
    current = first_day_of_month(today or date.today())
    months = [current]
    for _ in range(count - 1):
        current = (current - timedelta(days=1)).replace(day=1)
        months.append(current)
    return list(reversed(months))


class AdminDashboardSummaryView(APIView):
    """Figures for the admin overview. Every number here comes from the database."""

    authentication_classes = [ExpiringTokenAuthentication]
    permission_classes = [IsAdminUser]

    def get(self, request):
        today = date.today()
        month_start = first_day_of_month(today)
        next_month = (month_start.replace(day=28) + timedelta(days=4)).replace(day=1)
        months = month_starts(6, today)
        money_zero = Value(Decimal('0.00'), output_field=DecimalField(max_digits=14, decimal_places=2))

        members = User.objects.filter(is_staff=False)
        monthly_transactions = Transaction.objects.filter(
            transaction_date__gte=month_start,
            transaction_date__lt=next_month,
        )
        monthly_totals = monthly_transactions.aggregate(
            income=Coalesce(Sum('amount', filter=Q(transaction_type='income')), money_zero),
            expense=Coalesce(Sum('amount', filter=Q(transaction_type='expense')), money_zero),
        )
        monthly_income = monthly_totals['income']
        monthly_expenses = monthly_totals['expense']

        trend_rows = (
            Transaction.objects.filter(transaction_date__gte=months[0], transaction_date__lt=next_month)
            .exclude(transaction_type='transfer')
            .annotate(month=TruncMonth('transaction_date'))
            .values('month', 'transaction_type')
            .annotate(total=Sum('amount'), count=Count('id'))
        )
        trend = {item: {'income': Decimal('0.00'), 'expense': Decimal('0.00'), 'count': 0} for item in months}
        for row in trend_rows:
            key = row['month']
            key = key.date() if hasattr(key, 'date') else key
            if key in trend:
                trend[key][row['transaction_type']] = row['total'] or Decimal('0.00')
                trend[key]['count'] += row['count']

        signup_rows = (
            members.filter(date_joined__date__gte=months[0])
            .annotate(month=TruncMonth('date_joined'))
            .values('month')
            .annotate(total=Count('id'))
        )
        signups = {item: 0 for item in months}
        for row in signup_rows:
            key = row['month']
            key = key.date() if hasattr(key, 'date') else key
            if key in signups:
                signups[key] = row['total']

        top_categories = (
            monthly_transactions.filter(transaction_type='expense', category__isnull=False)
            .values('category__name', 'category__color')
            .annotate(total=Sum('amount'))
            .order_by('-total')[:5]
        )

        failed_logins_week = SecurityLog.objects.filter(
            status='failed', created_at__date__gte=today - timedelta(days=7)
        ).count()

        recent_users = members.select_related('profile').order_by('-date_joined')[:5]
        logs = SecurityLog.objects.select_related('user').order_by('-created_at')[:6]

        return Response(
            {
                'summary': {
                    'total_users': members.count(),
                    'active_users': members.filter(is_active=True).count(),
                    'active_30_days': members.filter(recent_activity_filter(active_cutoff())).count(),
                    'never_recorded': members.filter(transactions__isnull=True).count(),
                    'new_users_this_month': members.filter(date_joined__date__gte=month_start).count(),
                    'admin_accounts': User.objects.filter(is_staff=True).count(),
                    'total_accounts': FinancialAccount.objects.count(),
                    'total_transactions': Transaction.objects.count(),
                    'transactions_this_month': monthly_transactions.count(),
                    'total_categories': Category.objects.filter(user__isnull=True).count(),
                    'total_budgets': Budget.objects.filter(month=month_start).count(),
                    'total_goals': SavingsGoal.objects.count(),
                    'total_feedback': Feedback.objects.count(),
                    'open_feedback': Feedback.objects.filter(status='unresolved').count(),
                    'failed_logins_week': failed_logins_week,
                    'monthly_income': money(monthly_income),
                    'monthly_expenses': money(monthly_expenses),
                    'monthly_savings': money(monthly_income - monthly_expenses),
                },
                'trend': [
                    {
                        'month': item.strftime('%Y-%m'),
                        'income': money(trend[item]['income']),
                        'expense': money(trend[item]['expense']),
                        'transactions': trend[item]['count'],
                        'new_users': signups[item],
                    }
                    for item in months
                ],
                'top_categories': [
                    {'name': row['category__name'], 'color': row['category__color'], 'total': money(row['total'])}
                    for row in top_categories
                ],
                'recent_users': UserSerializer(recent_users, many=True).data,
                'logs': AdminSecurityLogRowSerializer(logs, many=True).data,
            }
        )
