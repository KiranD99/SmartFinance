from django.urls import path
from .views import ExpenseDonutChartView
from .views import IncomeExpenseBarView
from .views import IncomeExpenseSavingsLineView
from .views import DashboardSummaryView, CurrentMonthIncomeView
urlpatterns = [
    path("transactions/expense-donut/", ExpenseDonutChartView.as_view()),
    path("transactions/income-expense-bar/", IncomeExpenseBarView.as_view()),
    path("transactions/income-expense-savings-line/", IncomeExpenseSavingsLineView.as_view()),
    path("dashboard/summary/", DashboardSummaryView.as_view()),
    path("dashboard/monthly-income/", CurrentMonthIncomeView.as_view()),
]
