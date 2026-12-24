"""Work that should happen on its own: recurring transactions, bill reminders
and budget alerts.

Render's free plan has no scheduler, so this runs when the user opens the
dashboard or their notifications. Each step is safe to run again: it only adds
what is missing.
"""

import calendar
from datetime import date, timedelta
from decimal import Decimal

from django.db import transaction as db_transaction
from django.db.models import Sum
from django.utils import timezone

from .models import BillReminder, Budget, Notification, RecurringTransaction, SavingsGoal, Transaction
from .serializers import apply_transaction_effect

# Never create more than this many past runs of one recurring item at once,
# so a template with a very old start date cannot flood the account.
MAX_CATCH_UP_RUNS = 24


def add_months(value, months):
    month_index = value.month - 1 + months
    year = value.year + month_index // 12
    month = month_index % 12 + 1
    day = min(value.day, calendar.monthrange(year, month)[1])
    return date(year, month, day)


def next_date(value, frequency):
    if frequency == 'weekly':
        return value + timedelta(days=7)
    if frequency == 'biweekly':
        return value + timedelta(days=14)
    if frequency == 'yearly':
        return add_months(value, 12)
    return add_months(value, 1)


def notify_once(user, notification_type, title, message):
    """Adds a notification unless the same one already exists."""
    _, created = Notification.objects.get_or_create(
        user=user,
        notification_type=notification_type,
        title=title[:255],
        message=message,
    )
    return created


def run_recurring_transactions(user, today):
    created = 0
    templates = RecurringTransaction.objects.filter(user=user, is_active=True, next_run_date__lte=today)
    for template_id in templates.values_list('id', flat=True):
        with db_transaction.atomic():
            # Lock only the template row. PostgreSQL refuses to lock the joined
            # category, because a template may have no category.
            template = (
                RecurringTransaction.objects.select_for_update(of=('self',))
                .select_related('account', 'category')
                .get(id=template_id)
            )
            runs = 0
            while template.next_run_date <= today and runs < MAX_CATCH_UP_RUNS:
                generated = Transaction.objects.create(
                    user=user,
                    account=template.account,
                    category=template.category,
                    recurring_template=template,
                    amount=template.amount,
                    transaction_type=template.transaction_type,
                    transaction_date=template.next_run_date,
                    notes=template.notes or template.title,
                    is_auto_generated=True,
                )
                apply_transaction_effect(generated)
                template.account.refresh_from_db()
                template.next_run_date = next_date(template.next_run_date, template.frequency)
                runs += 1
            if runs == MAX_CATCH_UP_RUNS and template.next_run_date <= today:
                # Skip the rest of the backlog rather than adding years of entries.
                while template.next_run_date <= today:
                    template.next_run_date = next_date(template.next_run_date, template.frequency)
            template.save(update_fields=['next_run_date', 'updated_at'])
            created += runs
    return created


def send_bill_reminders(user, today):
    bills = BillReminder.objects.filter(user=user, is_active=True, is_paid=False)
    for bill in bills:
        if bill.due_date - timedelta(days=bill.reminder_days_before) > today:
            continue
        when = 'overdue since' if bill.due_date < today else 'due on'
        notify_once(
            user,
            'bill',
            f'Bill reminder: {bill.title}',
            f'{bill.title} ({bill.amount}) is {when} {bill.due_date:%b %d, %Y}.',
        )


def send_budget_alerts(user, today):
    month_start = today.replace(day=1)
    next_month = add_months(month_start, 1)
    budgets = Budget.objects.filter(user=user, month=month_start).select_related('category')
    for budget in budgets:
        if not budget.amount:
            continue
        spent = Transaction.objects.filter(
            user=user,
            category=budget.category,
            transaction_type='expense',
            transaction_date__gte=month_start,
            transaction_date__lt=next_month,
        ).aggregate(total=Sum('amount'))['total'] or Decimal('0')
        used = spent / budget.amount * 100
        label = f'{budget.category.name} ({month_start:%B %Y})'
        if used >= 100:
            notify_once(user, 'budget', f'Over budget: {label}', f'You spent {spent} of your {budget.amount} budget.')
        elif used >= budget.alert_threshold:
            notify_once(
                user,
                'budget',
                f'Budget alert: {label}',
                f'You have used {budget.alert_threshold}% or more of your {budget.amount} budget.',
            )


def process_due_items(user, today=None):
    today = today or timezone.localdate()
    run_recurring_transactions(user, today)
    send_bill_reminders(user, today)
    send_budget_alerts(user, today)
    send_goal_milestones(user)


def send_goal_milestones(user):
    """Cheers the user on when a savings goal reaches half, and when it is reached."""
    for goal in SavingsGoal.objects.filter(user=user, target_amount__gt=0):
        progress = goal.current_amount / goal.target_amount * 100
        if progress >= 100:
            notify_once(user, 'goal', f'Goal reached: {goal.name}', f'You saved {goal.current_amount} of {goal.target_amount}. Congratulations!')
        elif progress >= 50:
            notify_once(user, 'goal', f'Halfway there: {goal.name}', f'You have saved half of your {goal.target_amount} goal.')
