"""One consistent source for the dashboard graphs, built the same way as the dashboard cards:

  expense = what you spent yourself (not the mark-paid transactions) + the month's fixed payments
  income  = the income you set for the month, else the income transactions of that month
"""
import calendar
from datetime import date

from django.db.models import Sum

from api.loan_calc import add_months
from api.models import MonthlyIncome, Transaction

from .net_worth import record_snapshot
from .payments_due import all_payment_transaction_ids, fixed_payments_for_month


def _personal_qs(year, month, skip_ids):
    return Transaction.objects.filter(
        type__iexact="expense", date__year=year, date__month=month
    ).exclude(id__in=skip_ids)


def income_for_month(year, month):
    row = MonthlyIncome.objects.filter(month=date(year, month, 1)).first()
    if row:
        return float(row.amount)
    t = Transaction.objects.filter(type__iexact="income", date__year=year, date__month=month)
    return float(t.aggregate(x=Sum("amount"))["x"] or 0)


def expense_for_month(year, month, skip_ids, today):
    personal = _personal_qs(year, month, skip_ids).aggregate(x=Sum("amount"))["x"] or 0
    return float(personal) + float(fixed_payments_for_month(year, month, today)["total"])


def category_breakdown(year, month, skip_ids, today):
    rows = {}
    for r in _personal_qs(year, month, skip_ids).values("category").annotate(x=Sum("amount")):
        rows[r["category"]] = float(r["x"])
    for label, amount in fixed_payments_for_month(year, month, today)["by_kind"].items():
        rows[label] = rows.get(label, 0.0) + float(amount)
    total = sum(rows.values())
    data = [
        {"category": k, "amount": round(v, 2), "percentage": round(v / total * 100, 1) if total else 0}
        for k, v in sorted(rows.items(), key=lambda kv: -kv[1]) if v > 0
    ]
    return {"total": round(total, 2), "data": data}


def year_series(year, today):
    """12 months of income / expense / savings. Months after next month are left empty (None):
    nothing is known about them yet."""
    skip = all_payment_transaction_ids()
    horizon = add_months(date(today.year, today.month, 1), 1)
    rows = []
    for m in range(1, 13):
        label = calendar.month_abbr[m]
        if (year, m) > (horizon.year, horizon.month):
            rows.append({"month": label, "income": None, "expense": None, "savings": None})
            continue
        income = income_for_month(year, m)
        expense = expense_for_month(year, m, skip, today)
        rows.append({"month": label, "income": round(income, 2), "expense": round(expense, 2),
                     "savings": round(income - expense, 2)})
    return rows


def dashboard_charts(year, month, today=None):
    from planner.models import NetWorthSnapshot

    today = today or date.today()
    record_snapshot()  # make sure today's net worth point exists
    skip = all_payment_transaction_ids()
    history = [
        {"date": s.date.isoformat(), "net_worth": float(s.net_worth)}
        for s in NetWorthSnapshot.objects.order_by("-date")[:60]
    ][::-1]
    return {
        "year": year,
        "month": f"{year:04d}-{month:02d}",
        "breakdown": category_breakdown(year, month, skip, today),
        "months": year_series(year, today),
        "net_worth_history": history,
    }
