from django.db.models import Sum
from django.db.models.functions import ExtractMonth
from api.models import Transaction
from budget.models import MonthlyBudget
from savings.models import SavingsEntry


def monthly_net_savings(user, year, month):
    # Total expense for month
    expense = (
        Transaction.objects
        .filter(
            user=user,
            type="expense",
            date__year=year,
            date__month=month
        )
        .aggregate(total=Sum("amount"))["total"] or 0
    )

    # Budget for month
    budget = (
        MonthlyBudget.objects
        .filter(user=user, year=year, month=month)
        .first()
    )
    budget_amount = budget.amount if budget else 0

    # Budget-based savings
    budget_savings = max(0, budget_amount - expense)

    # Personal savings
    personal_savings = (
        SavingsEntry.objects
        .filter(user=user, date__year=year, date__month=month)
        .aggregate(total=Sum("amount"))["total"] or 0
    )

    return float(budget_savings + personal_savings)
