import pandas as pd
from django.db.models import Sum
from api.models import Transaction, MonthlyIncome

def income_expense_savings_monthly(user, year):
    # If dev mode and no user, grab first user
    if not user or user.is_anonymous:
        from django.contrib.auth import get_user_model
        user = get_user_model().objects.first()

    # 1. Get Income by month
    income_data = MonthlyIncome.objects.filter(user=user, month__year=year).values('month', 'amount')
    df_income = pd.DataFrame(list(income_data))
    
    # 2. Get Expenses (Transactions) by month
    expense_data = Transaction.objects.filter(
        user=user, transaction_type='EXPENSE', date__year=year
    ).values('date').annotate(total=Sum('amount'))
    df_expense = pd.DataFrame(list(expense_data))

    # 3. Create a master 12-month range
    df_months = pd.DataFrame({'month_idx': range(1, 13)})
    df_months['month_name'] = df_months['month_idx'].apply(lambda x: date(year, x, 1).strftime('%b'))

    # 4. Clean and Merge
    if not df_income.empty:
        df_income['month_idx'] = pd.to_datetime(df_income['month']).dt.month
        df_income = df_income.groupby('month_idx')['amount'].sum().reset_index()
    
    if not df_expense.empty:
        df_expense['month_idx'] = pd.to_datetime(df_expense['date']).dt.month
        df_expense = df_expense.groupby('month_idx')['total'].sum().reset_index()

    # Final Merge
    result = df_months.merge(df_income, on='month_idx', how='left').merge(df_expense, on='month_idx', how='left')
    result = result.fillna(0)
    
    # 5. Calculation for Line Chart
    result['savings'] = result['amount'] - result['total']

    # Rename for Frontend
    result = result.rename(columns={'amount': 'income', 'total': 'expense'})
    
    return result[['month_name', 'income', 'expense', 'savings']].to_dict(orient='records')