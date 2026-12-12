from .loan_calc import add_months


def renewal_for_month(sub, year, month):
    """(period_index, due_date) of the renewal falling in the given month, else None."""
    step = 1 if sub.billing_cycle == "monthly" else 12
    for k in range(0, 2000):
        due = add_months(sub.renewal_date, step * k)
        if (due.year, due.month) > (year, month):
            return None
        if (due.year, due.month) == (year, month):
            return k, due
    return None
