"""Dashboard extras that help people keep the habit: this week vs last week,
the logging streak, milestones and the current pay period's budget."""

from datetime import timedelta
from decimal import Decimal

from django.db.models import Sum
from django.db.models.functions import TruncDate

from api.models import Budget, SavingsGoal, Transaction
from api.schedules import pay_period

STREAK_MILESTONES = (3, 7, 14, 30, 60, 100, 365)
COUNT_MILESTONES = (1, 10, 50, 100, 500, 1000)


def _spent(user, start, end, **filters):
    total = Transaction.objects.filter(
        user=user, transaction_type='expense', transaction_date__gte=start, transaction_date__lte=end, **filters
    ).aggregate(total=Sum('amount'))['total']
    return (total or Decimal('0')).quantize(Decimal('0.01'))


def weekly_summary(user, today):
    """Spending from Monday to today, compared with the same days last week."""
    week_start = today - timedelta(days=today.weekday())
    last_start = week_start - timedelta(days=7)
    last_end = today - timedelta(days=7)
    this_week = _spent(user, week_start, today)
    last_week = _spent(user, last_start, last_end)
    change = None
    if last_week:
        change = round(float((this_week - last_week) / last_week * 100), 1)
    top = (
        Transaction.objects.filter(
            user=user, transaction_type='expense', transaction_date__gte=week_start, transaction_date__lte=today
        )
        .exclude(category__isnull=True)
        .values('category__name')
        .annotate(total=Sum('amount'))
        .order_by('-total')
        .first()
    )
    return {
        'week_start': week_start.isoformat(),
        'this_week_expenses': str(this_week),
        'last_week_expenses': str(last_week),
        'change_percentage': change,
        'top_category': top['category__name'] if top else None,
        'top_category_total': str(top['total'].quantize(Decimal('0.01'))) if top else None,
    }


def logging_streak(user, today):
    """Days in a row on which the user added at least one transaction themselves.

    Today does not break the streak yet: a streak that reached yesterday still counts.
    """
    days = set(
        Transaction.objects.filter(
            user=user, is_auto_generated=False, created_at__date__gte=today - timedelta(days=400)
        )
        .annotate(day=TruncDate('created_at'))
        .values_list('day', flat=True)
    )
    logged_today = today in days
    cursor = today if logged_today else today - timedelta(days=1)
    streak = 0
    while cursor in days:
        streak += 1
        cursor -= timedelta(days=1)
    return {'days': streak, 'logged_today': logged_today}


def milestones(user, streak_days):
    """Milestones reached so far, and the next one to aim for."""
    reached = []
    count = Transaction.objects.filter(user=user, is_auto_generated=False).count()
    reached += [{'code': 'transactions', 'value': value} for value in COUNT_MILESTONES if count >= value]
    reached += [{'code': 'streak', 'value': value} for value in STREAK_MILESTONES if streak_days >= value]
    for goal in SavingsGoal.objects.filter(user=user, target_amount__gt=0):
        progress = goal.current_amount / goal.target_amount * 100
        if progress >= 100:
            reached.append({'code': 'goal_done', 'name': goal.name})
        elif progress >= 50:
            reached.append({'code': 'goal_half', 'name': goal.name})

    next_streak = next((value for value in STREAK_MILESTONES if value > streak_days), None)
    next_count = next((value for value in COUNT_MILESTONES if value > count), None)
    return {
        'reached': reached,
        'transaction_count': count,
        'next_streak': next_streak,
        'next_transaction_count': next_count,
    }


def current_pay_period(user, today, schedule, monthly_goal):
    """The budget for this pay period. Twice-a-month pay splits each monthly budget in half."""
    start, end = pay_period(today, schedule)
    monthly_total = Budget.objects.filter(user=user, month=today.replace(day=1)).aggregate(
        total=Sum('amount')
    )['total']
    source = 'budgets'
    if not monthly_total:
        monthly_total = monthly_goal or Decimal('0')
        source = 'goal' if monthly_goal else 'none'
    share = Decimal('0.5') if schedule == 'semi_monthly' else Decimal('1')
    budget = (Decimal(monthly_total) * share).quantize(Decimal('0.01'))
    spent = _spent(user, start, end)
    return {
        'schedule': schedule,
        'start': start.isoformat(),
        'end': end.isoformat(),
        'days_left': (end - today).days,
        'budget': str(budget),
        'spent': str(spent),
        'remaining': str(budget - spent),
        'progress_percentage': round(float(spent / budget * 100), 1) if budget else None,
        'budget_source': source,
    }
