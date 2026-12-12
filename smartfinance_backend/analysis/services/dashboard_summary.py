from datetime import date

from django.db.models import Sum

from analysis.services.payments_due import all_payment_transaction_ids, fixed_payments_for_month
from api.models import Account, ExpenseLimit, Transaction
from analysis.services.chart_data import income_for_month


def dashboard_summary(user=None, year=None, month=None):
    """Summary cards for the dashboard.

    Only Account is user-scoped in the current data model; income, expense
    and transactions are global until those models get a user FK.
    """
    today = date.today()
    year, month = year or today.year, month or today.month

    # data is shared between signed-in users, so the balance covers every bank account
    total_balance = Account.objects.aggregate(total=Sum("balance"))["total"] or 0

    # the income you set for the month; if you haven't set one, the income transactions
    # (e.g. salary marked received on the Income page)
    monthly_income = income_for_month(year, month)

    # Expenses = what you spent yourself (expense transactions, except the ones the mark-paid
    # buttons create) + the month's fixed payments (rent, EMIs, premiums, subscriptions),
    # which are added automatically whether or not they are paid yet.
    personal = Transaction.objects.filter(
        type__iexact="expense", date__year=year, date__month=month
    ).exclude(id__in=all_payment_transaction_ids()).aggregate(total=Sum("amount"))["total"] or 0
    fixed = {k: float(v) for k, v in fixed_payments_for_month(year, month, today).items() if k != "by_kind"}
    monthly_expenses = float(personal) + fixed["total"]

    # spending allowance: this month's own value, else the latest earlier one
    first = date(year, month, 1)
    row = ExpenseLimit.objects.filter(month=first).first()
    inherited = False
    if row is None:
        row = ExpenseLimit.objects.filter(month__lt=first).order_by("-month").first()
        inherited = row is not None
    limit = float(row.amount) if row and row.amount > 0 else None

    return {
        "expense_limit": limit,
        "limit_inherited": bool(limit) and inherited,
        "total_balance": float(total_balance),
        "monthly_income": float(monthly_income),
        "monthly_expenses": monthly_expenses,
        "personal_expenses": float(personal),
        "fixed_payments": fixed["total"],
        "fixed_paid": fixed["paid"],
        "fixed_unpaid": fixed["unpaid"],
        "net_savings": float(monthly_income) - monthly_expenses,
    }
