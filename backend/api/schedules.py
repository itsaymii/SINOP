"""Date maths for pay periods (kinsenas at katapusan) and paluwagan rounds."""

import calendar
from datetime import date, timedelta


def month_end(value):
    return value.replace(day=calendar.monthrange(value.year, value.month)[1])


def add_months(value, months):
    month_index = value.month - 1 + months
    year = value.year + month_index // 12
    month = month_index % 12 + 1
    return date(year, month, min(value.day, calendar.monthrange(year, month)[1]))


def pay_period(today, schedule):
    """The first and last day of the pay period that holds `today`."""
    if schedule == 'semi_monthly':
        if today.day <= 15:
            return today.replace(day=1), today.replace(day=15)
        return today.replace(day=16), month_end(today)
    return today.replace(day=1), month_end(today)


def _next_semi_monthly(value):
    """The first 15th or last day of a month that is on or after `value`."""
    if value.day <= 15:
        return value.replace(day=15)
    return month_end(value)


def round_dates(start, frequency, count):
    """Dates of rounds 1..count. Twice-a-month rounds fall on the 15th and the last day."""
    dates = []
    if frequency == 'semi_monthly':
        current = _next_semi_monthly(start)
        for _ in range(count):
            dates.append(current)
            current = _next_semi_monthly(current + timedelta(days=1))
        return dates
    for index in range(count):
        if frequency == 'weekly':
            dates.append(start + timedelta(days=7 * index))
        else:
            dates.append(add_months(start, index))
    return dates


def paluwagan_status(group, today):
    """Where a paluwagan stands today: the current round, whose turn it is and what comes next."""
    members = list(group.members or [])
    total = len(members)
    if not total:
        return {'total_rounds': 0, 'current_round': 0, 'state': 'upcoming', 'rounds': []}

    dates = round_dates(group.start_date, group.frequency, total + 1)
    started = [index for index, value in enumerate(dates[:total], start=1) if value <= today]
    current = started[-1] if started else 0
    if current == 0:
        state = 'upcoming'
    elif dates[total] <= today:
        state = 'finished'
    else:
        state = 'active'

    paid = {int(number) for number in (group.paid_rounds or [])}
    rounds = [
        {
            'number': number,
            'date': dates[number - 1].isoformat(),
            'recipient': members[number - 1],
            'is_mine': group.my_position == number,
            'paid': number in paid,
        }
        for number in range(1, total + 1)
    ]
    next_round = next((item for item in rounds if item['number'] > current), None)
    my_round = rounds[group.my_position - 1] if group.my_position and group.my_position <= total else None
    return {
        'total_rounds': total,
        'current_round': current,
        'state': state,
        'current_recipient': members[current - 1] if current else None,
        'next_round': next_round,
        'my_round': my_round,
        'payout_amount': str(group.contribution_amount * total),
        'paid_count': len([number for number in paid if 1 <= number <= total]),
        'unpaid_due': [item['number'] for item in rounds if item['number'] <= current and not item['paid']],
        'rounds': rounds,
    }
