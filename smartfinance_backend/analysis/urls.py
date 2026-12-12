from django.urls import path
from .views import ExpenseDonutChartView
from .views import IncomeExpenseBarView
from .views import IncomeExpenseSavingsLineView
from .views import DashboardSummaryView, CurrentMonthIncomeView, PaymentsDueView, NetWorthView, DashboardChartsView, ExpenseLimitView, YearlyReportView, ExportTransactionsView, BackupView
urlpatterns = [
    path("transactions/expense-donut/", ExpenseDonutChartView.as_view()),
    path("transactions/income-expense-bar/", IncomeExpenseBarView.as_view()),
    path("transactions/income-expense-savings-line/", IncomeExpenseSavingsLineView.as_view()),
    path("dashboard/summary/", DashboardSummaryView.as_view()),
    path("reports/yearly/", YearlyReportView.as_view()),
    path("export/transactions.csv", ExportTransactionsView.as_view()),
    path("export/backup.json", BackupView.as_view()),
    path("dashboard/charts/", DashboardChartsView.as_view()),
    path("dashboard/net-worth/", NetWorthView.as_view()),
    path("dashboard/payments-due/", PaymentsDueView.as_view()),
    path("dashboard/expense-limit/", ExpenseLimitView.as_view()),
    path("dashboard/monthly-income/", CurrentMonthIncomeView.as_view()),
]
