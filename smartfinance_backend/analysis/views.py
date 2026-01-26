from django.shortcuts import render
from datetime import date
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny

# Import your services
from .services.transaction_donut import expense_donut_data
from .services.monthly_bar import income_vs_expense_monthly
from .services.income_expense_savings import income_expense_savings_monthly
from .services.net_savings import monthly_net_savings
from .services.dashboard_summary import dashboard_summary

class ExpenseDonutChartView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = [] # 🔓 Added to bypass token requirement

    def get(self, request):
        try:
            data = expense_donut_data(request.user)
            return Response(data)
        except Exception as e:
            print(f"Donut Chart Error: {e}")
            return Response({"error": str(e)}, status=500)

class IncomeExpenseBarView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = [] # 🔓 Added

    def get(self, request):
        try:
            data = income_vs_expense_monthly()
            return Response(data)
        except Exception as e:
            print(f"Bar Chart Error: {e}")
            return Response([], status=500)

class IncomeExpenseSavingsLineView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = [] # 🔓 Added

    def get(self, request):
        try:
            # Default to 2026 as per current date
            year = request.GET.get("year", 2026)
            data = income_expense_savings_monthly(request.user, int(year))
            return Response(data)
        except Exception as e:
            print(f"Line Chart Error: {e}")
            return Response([], status=500)

class NetSavingsStatView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = [] # 🔓 Added

    def get(self, request):
        try:
            today = date.today()
            value = monthly_net_savings(
                request.user,
                today.year,
                today.month
            )
            return Response({"net_savings": value})
        except Exception as e:
            print(f"Net Savings Error: {e}")
            return Response({"net_savings": 0}, status=500)

class DashboardSummaryView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = [] # 🔓 Added

    def get(self, request):
        try:
            data = dashboard_summary(request.user)
            return Response(data)
        except Exception as e:
            print(f"Dashboard Summary Error: {e}")
            return Response({"total_balance": 0, "monthly_income": 0}, status=500)