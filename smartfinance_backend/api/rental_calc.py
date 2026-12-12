"""Rental cost maths. Billing is per started period: renting a car for 61 minutes at an
hourly rate bills 2 hours; a monthly rental used for 35 days bills 2 months."""
import math
from datetime import datetime, timedelta
from decimal import Decimal

from django.utils import timezone

from .loan_calc import add_months, money


def _boundary(start, unit, n):
    """Start of period n+1 (i.e. end of n whole periods) for calendar-based units."""
    months = n if unit == "monthly" else 12 * n
    day = add_months(start.date(), months)
    return timezone.make_aware(datetime.combine(day, start.time()), start.tzinfo)


def periods_billed(start, end, unit):
    seconds = max((end - start).total_seconds(), 0)
    if unit == "hourly":
        return max(1, math.ceil(seconds / 3600))
    if unit == "daily":
        return max(1, math.ceil(seconds / 86400))
    n = 1
    while _boundary(start, unit, n) <= end and n < 1200:
        n += 1
    return n


def rental_metrics(rental, now=None):
    now = now or timezone.now()
    start = timezone.localtime(rental.start_at)
    end = timezone.localtime(rental.end_at) if rental.end_at else None
    rate, unit = Decimal(rental.rate_amount), rental.rate_unit

    if now < rental.start_at:
        status, billed_until = "Upcoming", None
    elif end and end <= now:
        status, billed_until = "Ended", end
    else:
        status, billed_until = "Active", end or timezone.localtime(now)

    units = periods_billed(start, billed_until, unit) if billed_until else 0
    cost = money(rate * units)

    next_billing = None
    if status == "Active" and unit != "hourly" and end is None:
        if unit == "daily":
            next_billing = start + timedelta(days=units)
        else:
            next_billing = _boundary(start, unit, units)

    monthly_equivalent = None
    if status == "Active":
        monthly_equivalent = {
            "monthly": rate, "yearly": rate / 12, "daily": rate * 30, "hourly": None,
        }[unit]

    return {
        "status": status,
        "periods_billed": units,
        "cost_to_date": cost,
        "next_billing": next_billing,
        "monthly_equivalent": money(monthly_equivalent) if monthly_equivalent is not None else None,
        "duration_hours": round((billed_until - start).total_seconds() / 3600, 1) if billed_until else 0,
    }


def rent_period_for_month(rental, year, month):
    """(period_index, due_date) of the recurring rent falling due in the month, else None.

    Only monthly/yearly rentals recur; a period counts only if it starts before the end."""
    if rental.rate_unit not in ("monthly", "yearly"):
        return None
    start = timezone.localtime(rental.start_at)
    step = 1 if rental.rate_unit == "monthly" else 12
    for k in range(0, 2000):
        due = add_months(start.date(), step * k)
        if (due.year, due.month) > (year, month):
            return None
        if (due.year, due.month) == (year, month):
            period_start = timezone.make_aware(datetime.combine(due, start.time()), start.tzinfo)
            if rental.end_at is not None and period_start >= rental.end_at:
                return None
            return k, due
    return None
