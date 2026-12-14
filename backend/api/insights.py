"""Figures for the signed-in user's Insights page.

Everything here is read from the user's own rows only. Months are sent as
"YYYY-MM" keys so the frontend can show them in the user's language.
"""

from datetime import date, timedelta
from decimal import Decimal

from django.db.models import Count, DecimalField, Q, Sum, Value
from django.db.models.functions import Coalesce, TruncMonth
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .authentication import ExpiringTokenAuthentication
from .models import Budget, Transaction

ZERO = Decimal('0.00')
MONEY = DecimalField(max_digits=14, decimal_places=2)


def money(value):
    return str((value or ZERO).quantize(Decimal('0.01')))


def month_start(value):
    return value.replace(day=1)


def next_month(value):
    return (value.replace(day=28) + timedelta(days=4)).replace(day=1)


def previous_month(value):
    return (value.replace(day=1) - timedelta(days=1)).replace(day=1)


def month_key(value):
    return value.strftime('%Y-%m')


def parse_month(value):
    """'2026-12' -> date(2026, 12, 1). Empty means this month."""
    if not value:
        return month_start(date.today())
    try:
        year, month = (int(part) for part in value.split('-'))
        return date(year, month, 1)
    except (TypeError, ValueError) as error:
        raise ValidationError({'month': 'Use a month like 2026-12.'}) from error


def parse_months(value, default=6):
    if not value:
        return default
    if not str(value).isdigit() or not 1 <= int(value) <= 24:
        raise ValidationError({'months': 'Use a number from 1 to 24.'})
    return int(value)


def change_percent(current, previous):
    if not previous:
        return None
    return round(float((current - previous) / previous * 100), 1)


def totals(queryset):
    zero = Value(ZERO, output_field=MONEY)
    result = queryset.aggregate(
        income=Coalesce(Sum('amount', filter=Q(transaction_type='income')), zero),
        expense=Coalesce(Sum('amount', filter=Q(transaction_type='expense')), zero),
        count=Count('id'),
    )
    return result['income'], result['expense'], result['count']


class InsightsView(APIView):
    authentication_classes = [ExpiringTokenAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        selected = parse_month(request.query_params.get('month'))
        months = parse_months(request.query_params.get('months'))
        today = date.today()

        transactions = Transaction.objects.filter(user=user)
        start = selected
        end = next_month(selected)
        previous = previous_month(selected)
        in_month = transactions.filter(transaction_date__gte=start, transaction_date__lt=end)
        in_previous = transactions.filter(transaction_date__gte=previous, transaction_date__lt=start)

        income, expense, count = totals(in_month)
        prev_income, prev_expense, _ = totals(in_previous)
        net = income - expense
        savings_rate = round(float(net / income * 100), 1) if income else None

        # Days counted for the daily average: the whole month, or up to today for the current month.
        days_in_month = (end - start).days
        if start <= today < end:
            days_counted = today.day
            projected_expense = expense / days_counted * days_in_month if days_counted else expense
        else:
            days_counted = days_in_month
            projected_expense = None
        average_daily = expense / days_counted if days_counted else ZERO

        # Income and expenses for each month in the range, the selected month last.
        range_start = selected
        for _ in range(months - 1):
            range_start = previous_month(range_start)
        monthly_rows = (
            transactions.filter(transaction_date__gte=range_start, transaction_date__lt=end)
            .annotate(month=TruncMonth('transaction_date'))
            .values('month')
            .annotate(
                income=Coalesce(Sum('amount', filter=Q(transaction_type='income')), Value(ZERO, output_field=MONEY)),
                expense=Coalesce(Sum('amount', filter=Q(transaction_type='expense')), Value(ZERO, output_field=MONEY)),
            )
        )
        by_month = {month_key(row['month']): row for row in monthly_rows if row['month']}
        series = []
        cursor = range_start
        while cursor < end:
            row = by_month.get(month_key(cursor), {})
            row_income = row.get('income') or ZERO
            row_expense = row.get('expense') or ZERO
            series.append(
                {
                    'month': month_key(cursor),
                    'income': money(row_income),
                    'expense': money(row_expense),
                    'net': money(row_income - row_expense),
                }
            )
            cursor = next_month(cursor)

        # Spending by category this month, with last month's figure and any budget.
        def category_totals(queryset, transaction_type):
            rows = (
                queryset.filter(transaction_type=transaction_type)
                .values('category_id', 'category__name', 'category__color')
                .annotate(total=Sum('amount'), count=Count('id'))
                .order_by('-total')
            )
            return list(rows)

        previous_by_category = {
            row['category_id']: row['total'] for row in category_totals(in_previous, 'expense')
        }
        budgets = {
            budget.category_id: budget.amount
            for budget in Budget.objects.filter(user=user, month=start)
        }
        expense_categories = []
        for row in category_totals(in_month, 'expense'):
            category_id = row['category_id']
            budget = budgets.get(category_id)
            expense_categories.append(
                {
                    'id': category_id,
                    'name': row['category__name'],
                    'color': row['category__color'] or '#94a3b8',
                    'total': money(row['total']),
                    'count': row['count'],
                    'share': round(float(row['total'] / expense * 100), 1) if expense else 0,
                    'previous': money(previous_by_category.get(category_id)),
                    'change': change_percent(row['total'], previous_by_category.get(category_id)),
                    'budget': money(budget) if budget is not None else None,
                }
            )

        income_categories = [
            {
                'id': row['category_id'],
                'name': row['category__name'],
                'color': row['category__color'] or '#94a3b8',
                'total': money(row['total']),
                'share': round(float(row['total'] / income * 100), 1) if income else 0,
            }
            for row in category_totals(in_month, 'income')
        ]

        daily_rows = (
            in_month.filter(transaction_type='expense')
            .values('transaction_date')
            .annotate(total=Sum('amount'))
        )
        daily_totals = {row['transaction_date'].day: row['total'] for row in daily_rows}
        daily = [{'day': day, 'total': money(daily_totals.get(day))} for day in range(1, days_in_month + 1)]

        # Spending by weekday across the selected month (Monday is 0).
        weekday = [ZERO] * 7
        for row in daily_rows:
            weekday[row['transaction_date'].weekday()] += row['total']

        top_expenses = [
            {
                'id': item.id,
                'date': item.transaction_date.isoformat(),
                'amount': money(item.amount),
                'category': item.category.name if item.category else None,
                'color': item.category.color if item.category else None,
                'account': item.account.name,
                'notes': item.notes,
            }
            for item in in_month.filter(transaction_type='expense')
            .select_related('category', 'account')
            .order_by('-amount', '-transaction_date')[:5]
        ]

        return Response(
            {
                'month': month_key(selected),
                'months': months,
                'summary': {
                    'income': money(income),
                    'expense': money(expense),
                    'net': money(net),
                    'count': count,
                    'savings_rate': savings_rate,
                    'previous_income': money(prev_income),
                    'previous_expense': money(prev_expense),
                    'income_change': change_percent(income, prev_income),
                    'expense_change': change_percent(expense, prev_expense),
                    'average_daily_expense': money(average_daily),
                    'projected_expense': money(projected_expense) if projected_expense is not None else None,
                    'days_counted': days_counted,
                    'days_in_month': days_in_month,
                },
                'series': series,
                'expense_categories': expense_categories,
                'income_categories': income_categories,
                'daily': daily,
                'weekday': [money(value) for value in weekday],
                'top_expenses': top_expenses,
                'has_any_transactions': transactions.exists(),
            }
        )
