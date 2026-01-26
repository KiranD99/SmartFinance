from django.db.models import Sum
from api.models import Account, Transaction, MonthlyExpense, MonthlyIncome
from datetime import date

def dashboard_summary(user):
    # 🔓 DEV MODE: If no user, fetch the first user in DB so charts aren't empty
    if user is None or user.is_anonymous:
        from django.contrib.auth import get_user_model
        User = get_user_model()
        user = User.objects.first() # Grab the first user to show their data
        if not user:
            return {"total_balance": 0, "monthly_income": 0, "monthly_expenses": 0, "net_savings": 0}

    try:
        today = date.today()

        # 1. Total Balance (Sum of all accounts)
        total_balance = Account.objects.filter(user=user).aggregate(total=Sum("balance"))["total"] or 0

        # 2. Monthly Income (From your Manual Entry model)
        # We look for the record specifically created for this month
        income_record = MonthlyIncome.objects.filter(
            user=user, 
            month__year=today.year, 
            month__month=today.month
        ).aggregate(total=Sum("amount"))["total"] or 0

        # 3. Monthly Expense Limit (The manually entered budget)
        expense_limit = MonthlyExpense.objects.filter(
            user=user,
            month__year=today.year,
            month__month=today.month
        ).values_list('limit', flat=True).first() or 0

        # 4. Net Savings Calculation (Income - Actual Transactions)
        actual_spending = Transaction.objects.filter(
            user=user,
            transaction_type="EXPENSE",
            date__year=today.year,
            date__month=today.month
        ).aggregate(total=Sum("amount"))["total"] or 0
        
        net_savings = float(income_record) - float(actual_spending)

        return {
            "total_balance": float(total_balance),
            "monthly_income": float(income_record),
            "monthly_expenses": float(expense_limit),
            "net_savings": float(net_savings),
        }
    except Exception as e:
        print(f"Error calculating dashboard summary: {e}")
        return {"total_balance": 0, "monthly_income": 0, "monthly_expenses": 0, "net_savings": 0}