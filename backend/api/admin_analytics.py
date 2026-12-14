"""Analytics for the admin console: how users spend, save and budget.

Every figure here is a total or a count across users. Nothing names a user or
shows a single transaction, so admins can see patterns without reading anyone's
finances. Money is only added up within one currency at a time.
"""

from datetime import date, timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db.models import Count, F, Q, Sum
from django.db.models.functions import Coalesce, TruncMonth
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from .admin_api import ZERO, AdminOnlyMixin, active_cutoff, money, percent, recent_activity_filter
from .models import Budget, FinancialAccount, SavingsGoal, Transaction
from .services import first_day_of_month

User = get_user_model()

PERIODS = (1, 3, 6, 12)


def month_starts(count, today):
    current = first_day_of_month(today)
    months = [current]
    for _ in range(count - 1):
        current = (current - timedelta(days=1)).replace(day=1)
        months.append(current)
    return list(reversed(months))


def next_month_start(value):
    return (value.replace(day=28) + timedelta(days=4)).replace(day=1)


def as_date(value):
    return value.date() if hasattr(value, 'date') else value


def savings_rate(income, expense):
    if not income:
        return None
    return round(float((income - expense) * 100 / income), 1)


class AdminAnalyticsView(AdminOnlyMixin, APIView):
    def get(self, request):
        today = timezone.localdate()
        try:
            months_count = int(request.query_params.get('months', 6))
        except ValueError as error:
            raise ValidationError({'months': 'Use 1, 3, 6 or 12.'}) from error
        if months_count not in PERIODS:
            raise ValidationError({'months': 'Use 1, 3, 6 or 12.'})

        months = month_starts(months_count, today)
        start, end = months[0], next_month_start(months[-1])
        members = User.objects.filter(is_staff=False)

        # Pick the currency to add money up in: the one asked for, or the most used.
        currencies = list(
            FinancialAccount.objects.filter(user__is_staff=False)
            .values(code=F('currency'))
            .annotate(users=Count('user', distinct=True))
            .order_by('-users', 'code')
        )
        currency = (request.query_params.get('currency') or '').upper() or (currencies[0]['code'] if currencies else 'PHP')
        if currencies and currency not in {item['code'] for item in currencies}:
            raise ValidationError({'currency': 'No user has an account in this currency.'})

        period = Transaction.objects.filter(
            user__is_staff=False,
            account__currency=currency,
            transaction_date__gte=start,
            transaction_date__lt=end,
        ).exclude(transaction_type='transfer')
        expenses = period.filter(transaction_type='expense')

        totals = period.aggregate(
            income=Coalesce(Sum('amount', filter=Q(transaction_type='income')), ZERO),
            expense=Coalesce(Sum('amount', filter=Q(transaction_type='expense')), ZERO),
            users=Count('user', distinct=True),
        )
        spenders = expenses.values('user').distinct().count()

        return Response(
            {
                'period': {'months': months_count, 'start': start.isoformat(), 'end': (end - timedelta(days=1)).isoformat()},
                'currency': currency,
                'currencies': currencies,
                'users': self.user_figures(members, start),
                'money': {
                    'income': money(totals['income']),
                    'expense': money(totals['expense']),
                    'net': money(totals['income'] - totals['expense']),
                    'savings_rate': savings_rate(totals['income'], totals['expense']),
                    'users_with_records': totals['users'],
                    'average_expense_per_user': money(totals['expense'] / spenders if spenders else Decimal('0')),
                },
                'trend': self.trend(period, members, months),
                'categories': self.categories(expenses, totals['expense']),
                'savers': self.savers(period),
                'budgets': self.budgets(today, currency),
                'goals': self.goals(currency),
                'accounts': self.accounts(currency),
            }
        )

    def user_figures(self, members, start):
        recent = recent_activity_filter(active_cutoff())
        with_records = members.filter(transactions__isnull=False).distinct()
        total = members.count()
        active = members.filter(recent).count()
        return {
            'total': total,
            'turned_off': members.filter(is_active=False).count(),
            'active_30_days': active,
            'active_rate': percent(active, total),
            'quiet': with_records.exclude(recent).count(),
            'never_recorded': members.exclude(pk__in=with_records.values('pk')).count(),
            'new_in_period': members.filter(date_joined__date__gte=start).count(),
        }

    def trend(self, period, members, months):
        rows = (
            period.annotate(month=TruncMonth('transaction_date'))
            .values('month')
            .annotate(
                income=Coalesce(Sum('amount', filter=Q(transaction_type='income')), ZERO),
                expense=Coalesce(Sum('amount', filter=Q(transaction_type='expense')), ZERO),
                users=Count('user', distinct=True),
            )
        )
        by_month = {as_date(row['month']): row for row in rows}
        signups = {
            as_date(row['month']): row['total']
            for row in members.filter(date_joined__date__gte=months[0])
            .annotate(month=TruncMonth('date_joined'))
            .values('month')
            .annotate(total=Count('id'))
        }
        result = []
        for month in months:
            row = by_month.get(month, {})
            income = row.get('income', Decimal('0'))
            expense = row.get('expense', Decimal('0'))
            result.append(
                {
                    'month': month.strftime('%Y-%m'),
                    'income': money(income),
                    'expense': money(expense),
                    'savings_rate': savings_rate(income, expense),
                    'users_with_records': row.get('users', 0),
                    'new_users': signups.get(month, 0),
                }
            )
        return result

    def categories(self, expenses, total_expense):
        rows = (
            expenses.values(name=F('category__name'), color=F('category__color'))
            .annotate(total=Sum('amount'), users=Count('user', distinct=True), count=Count('id'))
            .order_by('-total')[:10]
        )
        return [
            {
                'name': row['name'] or '',
                'color': row['color'] or '#94a3b8',
                'total': money(row['total']),
                'share': round(float(row['total'] * 100 / total_expense), 1) if total_expense else 0,
                'users': row['users'],
                'transactions': row['count'],
                'average_per_user': money(row['total'] / row['users'] if row['users'] else Decimal('0')),
            }
            for row in rows
        ]

    def savers(self, period):
        """How many users kept part of their income in the period, grouped by how much."""
        groups = {'overspent': 0, 'under_10': 0, 'from_10_to_20': 0, 'over_20': 0, 'no_income': 0}
        per_user = period.values('user').annotate(
            income=Coalesce(Sum('amount', filter=Q(transaction_type='income')), ZERO),
            expense=Coalesce(Sum('amount', filter=Q(transaction_type='expense')), ZERO),
        )
        for row in per_user:
            rate = savings_rate(row['income'], row['expense'])
            if rate is None:
                groups['no_income'] += 1
            elif rate < 0:
                groups['overspent'] += 1
            elif rate < 10:
                groups['under_10'] += 1
            elif rate < 20:
                groups['from_10_to_20'] += 1
            else:
                groups['over_20'] += 1
        return groups

    def budgets(self, today, currency):
        """This month's budgets: how many are within, near or over their limit, and the
        categories that go over most often. Spending is matched in the budget's own month."""
        month_start = first_day_of_month(today)
        month_end = next_month_start(month_start)
        budgets = (
            Budget.objects.filter(user__is_staff=False, month=month_start)
            .select_related('category')
            .annotate(
                spent=Coalesce(
                    Sum(
                        'category__transactions__amount',
                        filter=Q(
                            category__transactions__user=F('user'),
                            category__transactions__transaction_type='expense',
                            category__transactions__account__currency=currency,
                            category__transactions__transaction_date__gte=month_start,
                            category__transactions__transaction_date__lt=month_end,
                        ),
                    ),
                    ZERO,
                )
            )
        )
        within = near = over = 0
        by_category = {}
        for budget in budgets:
            used = (budget.spent * 100 / budget.amount) if budget.amount else Decimal('0')
            if budget.spent > budget.amount:
                over += 1
            elif used >= budget.alert_threshold:
                near += 1
            else:
                within += 1
            item = by_category.setdefault(
                budget.category_id,
                {'name': budget.category.name, 'color': budget.category.color, 'budgets': 0, 'over': 0},
            )
            item['budgets'] += 1
            item['over'] += 1 if budget.spent > budget.amount else 0
        total = within + near + over
        most_over = sorted(
            (item for item in by_category.values() if item['over']),
            key=lambda item: (-item['over'] / item['budgets'], -item['budgets'], item['name']),
        )[:5]
        return {
            'month': month_start.strftime('%Y-%m'),
            'total': total,
            'within': within,
            'near': near,
            'over': over,
            'kept_rate': percent(within + near, total),
            'users_with_budgets': budgets.values('user').distinct().count(),
            'most_over': [dict(item, over_rate=percent(item['over'], item['budgets'])) for item in most_over],
        }

    def goals(self, currency):
        # Goals have no currency of their own, so they follow the user's main currency.
        goals = SavingsGoal.objects.filter(user__is_staff=False, user__financial_accounts__currency=currency).distinct()
        figures = SavingsGoal.objects.filter(pk__in=goals.values('pk')).aggregate(
            target=Coalesce(Sum('target_amount'), ZERO),
            saved=Coalesce(Sum('current_amount'), ZERO),
        )
        total = goals.count()
        completed = goals.filter(current_amount__gte=F('target_amount')).count()
        today = date.today()
        overdue = goals.filter(target_date__lt=today, current_amount__lt=F('target_amount')).count()
        return {
            'total': total,
            'users_with_goals': goals.values('user').distinct().count(),
            'completed': completed,
            'overdue': overdue,
            'target': money(figures['target']),
            'saved': money(figures['saved']),
            'progress': percent(figures['saved'], figures['target']),
        }

    def accounts(self, currency):
        rows = (
            FinancialAccount.objects.filter(user__is_staff=False, currency=currency, is_active=True)
            .values('account_type')
            .annotate(count=Count('id'), users=Count('user', distinct=True))
            .order_by('-count', 'account_type')
        )
        return [{'type': row['account_type'], 'count': row['count'], 'users': row['users']} for row in rows]
