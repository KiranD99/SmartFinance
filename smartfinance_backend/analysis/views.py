from django.shortcuts import render
from datetime import date
from decimal import Decimal, InvalidOperation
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

def _parse_month(value):
    """'YYYY-MM' -> (year, month); anything else -> (None, None) meaning current month."""
    try:
        y, m = str(value).split("-")
        y, m = int(y), int(m)
        if 1 <= m <= 12 and 2000 <= y <= 2100:
            return y, m
    except ValueError:
        pass
    return None, None


class DashboardSummaryView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = [] # 🔓 Added

    def get(self, request):
        try:
            y, m = _parse_month(request.GET.get("month"))
            data = dashboard_summary(request.user, y, m)
            return Response(data)
        except Exception as e:
            print(f"Dashboard Summary Error: {e}")
            return Response({"total_balance": 0, "monthly_income": 0}, status=500)


class CurrentMonthIncomeView(APIView):
    """Set (create or overwrite) the income received for the current month."""
    permission_classes = [AllowAny]
    authentication_classes = []

    def put(self, request):
        from api.models import MonthlyIncome
        try:
            amount = Decimal(str(request.data.get("amount")))
        except (InvalidOperation, TypeError):
            return Response({"error": "amount must be a number"}, status=400)
        if not amount.is_finite() or amount < 0 or amount >= Decimal("100000000"):
            return Response({"error": "amount must be between 0 and 9,99,99,999.99"}, status=400)

        y, m = _parse_month(request.data.get("month"))
        month = date(y, m, 1) if y else date.today().replace(day=1)
        MonthlyIncome.objects.update_or_create(month=month, defaults={"amount": amount})
        return Response(dashboard_summary(request.user, y, m))
