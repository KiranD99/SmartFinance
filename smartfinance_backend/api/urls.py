from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    AccountViewSet,
    TransactionViewSet,
    GoalViewSet,
    LoanViewSet,
    SubscriptionViewSet,
    InvestmentViewSet,
    MonthlyIncomeViewSet,
    MonthlyExpenseViewSet,
    RentalViewSet,
    AssetViewSet,
)

router = DefaultRouter()
router.register(r'accounts', AccountViewSet)
router.register(r"transactions", TransactionViewSet)
router.register(r"goals", GoalViewSet)
router.register(r'loans', LoanViewSet)
router.register(r'subscriptions', SubscriptionViewSet)
router.register(r'rentals', RentalViewSet)
router.register(r'assets', AssetViewSet)
router.register(r'investments', InvestmentViewSet)
router.register(r"monthly-incomes", MonthlyIncomeViewSet, basename="monthly-income")
router.register(r'monthly-expense', MonthlyExpenseViewSet, basename='monthly-expense')

urlpatterns = [
    path('', include(router.urls)),
]
