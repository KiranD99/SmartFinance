from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("budgets", views.CategoryBudgetViewSet)
router.register("credit-cards", views.CreditCardViewSet)
router.register("insurance", views.InsurancePolicyViewSet)
router.register("income-sources", views.IncomeSourceViewSet)
router.register("debts", views.PersonalDebtViewSet)
router.register("tax-entries", views.TaxEntryViewSet)
router.register("tax-payments", views.TaxPaymentViewSet)
router.register("tax-checklist", views.TaxChecklistViewSet)
router.register("people", views.PersonViewSet)
router.register("shared-expenses", views.SharedExpenseViewSet)
router.register("settlements", views.SettlementViewSet)

urlpatterns = router.urls + [
    path("tax-summary/", views.TaxSummaryView.as_view()),
    path("retirement/", views.RetirementView.as_view()),
    path("net-worth-history/", views.NetWorthHistoryView.as_view()),
]
