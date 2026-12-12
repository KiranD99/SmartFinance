from django.db.models import Sum
from django.db.models.functions import ExtractMonth
from api.models import Transaction
import calendar


def income_vs_expense_monthly(year=None):
    qs = (
        Transaction.objects
        .annotate(month=ExtractMonth("date"))
        .values("month", "type")
        .annotate(total=Sum("amount"))
    )

    data_map = {m: {"income": 0, "expense": 0} for m in range(1, 13)}

    for row in qs:
        data_map[row["month"]][row["type"].lower()] = float(row["total"])

    result = []
    for month in range(1, 13):
        result.append({
            "month": calendar.month_abbr[month],
            "income": data_map[month]["income"],
            "expense": data_map[month]["expense"],
        })

    return result
