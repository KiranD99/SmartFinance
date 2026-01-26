from django.db.models import Sum
from api.models import Transaction


def expense_donut_data(user):
    if not user or user.is_anonymous:
        expenses = (
            Transaction.objects
            .filter(type="expense")
            .values("category")
            .annotate(total=Sum("amount"))
        )
    else:
        expenses = (
            Transaction.objects
            .filter(user=user, type="expense")
            .values("category")
            .annotate(total=Sum("amount"))
        )

    total_expense = sum(item["total"] for item in expenses)

    result = []
    for item in expenses:
        percentage = (item["total"] / total_expense) * 100 if total_expense else 0
        result.append({
            "category": item["category"],
            "amount": float(item["total"]),
            "percentage": round(percentage, 2)
        })

    return {
        "total_expense": float(total_expense),
        "data": result
    }
