import calendar

from django.db.models import Sum
from django.db.models.functions import ExtractMonth

from api.models import MonthlyIncome, Transaction


def income_expense_savings_monthly(user, year):
    """Per-month income, expense and savings for a year (12 rows, Jan-Dec)."""
    income_by_month = {
        r["m"]: float(r["total"])
        for r in MonthlyIncome.objects.filter(month__year=year)
        .annotate(m=ExtractMonth("month"))
        .values("m")
        .annotate(total=Sum("amount"))
    }
    expense_by_month = {
        r["m"]: float(r["total"])
        for r in Transaction.objects.filter(type__iexact="expense", date__year=year)
        .annotate(m=ExtractMonth("date"))
        .values("m")
        .annotate(total=Sum("amount"))
    }

    result = []
    for m in range(1, 13):
        income = income_by_month.get(m, 0.0)
        expense = expense_by_month.get(m, 0.0)
        result.append({
            "month_name": calendar.month_abbr[m],
            "income": income,
            "expense": expense,
            "savings": income - expense,
        })
    return result
