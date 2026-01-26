from rest_framework import viewsets
from .models import Account, Transaction, Goal, Loan, Subscription, Investment, MonthlyIncome, MonthlyExpense
from .serializers.account_serializer import AccountSerializer
from .serializers.transaction_serializer import TransactionSerializer
from api.serializers.goal_serializer import GoalSerializer
from .serializers.loan_serializer import LoanSerializer
from .serializers.subscription_serializer import SubscriptionSerializer
from .serializers.investment_serializer import InvestmentSerializer
from .serializers.monthlyIncome_serializer import MonthlyIncomeSerializer
from .serializers.monthlyExpense_serializer import MonthlyExpenseSerializer

class AccountViewSet(viewsets.ModelViewSet):
    queryset = Account.objects.all()
    serializer_class = AccountSerializer

class TransactionViewSet(viewsets.ModelViewSet):
    queryset = Transaction.objects.all().order_by("-date")
    serializer_class = TransactionSerializer

class GoalViewSet(viewsets.ModelViewSet):
    queryset = Goal.objects.all().order_by("deadline")
    serializer_class = GoalSerializer

class LoanViewSet(viewsets.ModelViewSet):
    queryset = Loan.objects.all()
    serializer_class = LoanSerializer

class SubscriptionViewSet(viewsets.ModelViewSet):
    queryset = Subscription.objects.all()
    serializer_class = SubscriptionSerializer

class InvestmentViewSet(viewsets.ModelViewSet):
    queryset = Investment.objects.all()
    serializer_class = InvestmentSerializer

class MonthlyIncomeViewSet(viewsets.ModelViewSet):
    queryset = MonthlyIncome.objects.all().order_by('-month')
    serializer_class = MonthlyIncomeSerializer

class MonthlyExpenseViewSet(viewsets.ModelViewSet):
    queryset = MonthlyExpense.objects.all().order_by('-month')
    serializer_class = MonthlyExpenseSerializer