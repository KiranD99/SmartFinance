from datetime import date

from django.db.models import Sum

from api.models import Account, MonthlyIncome, Transaction


def dashboard_summary(user=None, year=None, month=None):
    """Summary cards for the dashboard.

    Only Account is user-scoped in the current data model; income, expense
    and transactions are global until those models get a user FK.
    """
    today = date.today()
    year, month = year or today.year, month or today.month

    accounts = Account.objects.all()
    if user is not None and user.is_authenticated:
        accounts = accounts.filter(user=user)
    total_balance = accounts.aggregate(total=Sum("balance"))["total"] or 0

    monthly_income = MonthlyIncome.objects.filter(
        month__year=year, month__month=month
    ).aggregate(total=Sum("amount"))["total"] or 0

    # Expenses are the sum of this month's expense transactions
    monthly_expenses = Transaction.objects.filter(
        type__iexact="expense", date__year=year, date__month=month
    ).aggregate(total=Sum("amount"))["total"] or 0

    return {
        "total_balance": float(total_balance),
        "monthly_income": float(monthly_income),
        "monthly_expenses": float(monthly_expenses),
        "net_savings": float(monthly_income) - float(monthly_expenses),
    }
