import json
from datetime import date

from django.db import transaction as db_transaction
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.response import Response
from .importers import parse_statement, mark_duplicates, ImportError_, MAX_ROWS
from .loan_calc import loan_metrics, add_months
from django.utils import timezone
from decimal import Decimal, InvalidOperation
from .models import GoalContribution, Rental, LoanPayment, Account, Transaction, Goal, Loan, Subscription, Investment, MonthlyIncome, MonthlyExpense
from .serializers.account_serializer import AccountSerializer
from .serializers.transaction_serializer import TransactionSerializer
from api.serializers.goal_serializer import GoalSerializer
from .serializers.loan_serializer import LoanSerializer
from .serializers.rental_serializer import RentalSerializer
from .serializers.subscription_serializer import SubscriptionSerializer
from .serializers.investment_serializer import InvestmentSerializer
from .serializers.monthlyIncome_serializer import MonthlyIncomeSerializer
from .serializers.monthlyExpense_serializer import MonthlyExpenseSerializer

class AccountViewSet(viewsets.ModelViewSet):
    queryset = Account.objects.all().order_by("-balance", "id")
    serializer_class = AccountSerializer

    def perform_create(self, serializer):
        # DEV MODE (no login yet): attach new accounts to the logged-in user if any,
        # otherwise to the first user, like the dashboard does.
        from django.contrib.auth import get_user_model
        user = self.request.user if self.request.user.is_authenticated else get_user_model().objects.first()
        serializer.save(user=user)

class TransactionViewSet(viewsets.ModelViewSet):
    queryset = Transaction.objects.all().order_by("-date", "-id")
    serializer_class = TransactionSerializer

    @action(detail=False, methods=["post"], url_path="import-preview",
            parser_classes=[MultiPartParser, FormParser])
    def import_preview(self, request):
        """Parse an uploaded statement and return rows for review. Saves nothing."""
        upload = request.FILES.get("file")
        if not upload:
            return Response({"error": "No file uploaded."}, status=status.HTTP_400_BAD_REQUEST)
        mapping = None
        if request.data.get("mapping"):
            try:
                mapping = json.loads(request.data["mapping"])
            except ValueError:
                return Response({"error": "Invalid column mapping."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            result = parse_statement(
                upload.name, upload.read(),
                override_mapping=mapping,
                override_platform=request.data.get("platform") or None,
            )
        except ImportError_ as exc:
            return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(result)

    @action(detail=False, methods=["post"], url_path="import-confirm",
            parser_classes=[JSONParser])
    def import_confirm(self, request):
        """Save the reviewed rows. Rows that already exist are skipped."""
        rows = request.data.get("rows")
        if not isinstance(rows, list) or not rows:
            return Response({"error": "No rows to import."}, status=status.HTTP_400_BAD_REQUEST)
        if len(rows) > MAX_ROWS:
            return Response({"error": "Too many rows."}, status=status.HTTP_400_BAD_REQUEST)

        serializer = TransactionSerializer(data=rows, many=True)
        if not serializer.is_valid():
            return Response({"error": "Some rows are invalid.", "details": serializer.errors},
                            status=status.HTTP_400_BAD_REQUEST)

        clean = [
            {"date": r["date"].isoformat(), "amount": str(r["amount"]),
             "description": r["description"], "type": r["type"]}
            for r in serializer.validated_data
        ]
        mark_duplicates(clean)
        fresh = [v for v, c in zip(serializer.validated_data, clean) if not c["duplicate"]]
        with db_transaction.atomic():
            Transaction.objects.bulk_create([Transaction(**v) for v in fresh])
        return Response({"imported": len(fresh), "skipped_duplicates": len(rows) - len(fresh)},
                        status=status.HTTP_201_CREATED)

class GoalViewSet(viewsets.ModelViewSet):
    queryset = Goal.objects.all().order_by("deadline", "id")
    serializer_class = GoalSerializer

    @action(detail=True, methods=["post"], url_path="add-savings")
    def add_savings(self, request, pk=None):
        """Add money to a goal (negative amount = withdraw). Keeps a history entry."""
        goal = self.get_object()
        try:
            amount = Decimal(str(request.data.get("amount")))
        except (InvalidOperation, TypeError):
            return Response({"error": "Enter a valid amount."}, status=status.HTTP_400_BAD_REQUEST)
        if not amount.is_finite() or amount == 0 or abs(amount) >= Decimal("10000000000"):
            return Response({"error": "Enter a non-zero amount."}, status=status.HTTP_400_BAD_REQUEST)
        amount = amount.quantize(Decimal("0.01"))
        if goal.saved_amount + amount < 0:
            return Response({"error": "You can't withdraw more than what is saved."},
                            status=status.HTTP_400_BAD_REQUEST)
        with db_transaction.atomic():
            goal.saved_amount += amount
            goal.save(update_fields=["saved_amount"])
            GoalContribution.objects.create(
                goal=goal, amount=amount, note=str(request.data.get("note", ""))[:100]
            )
        return Response(self.get_serializer(Goal.objects.get(pk=goal.pk)).data)

class LoanViewSet(viewsets.ModelViewSet):
    queryset = Loan.objects.all().order_by("id")
    serializer_class = LoanSerializer

    def _respond(self, loan, http_status=status.HTTP_200_OK):
        loan = Loan.objects.get(pk=loan.pk)
        return Response(self.get_serializer(loan).data, status=http_status)

    @action(detail=True, methods=["post"], url_path="mark-paid")
    def mark_paid(self, request, pk=None):
        """Record the next EMI as paid and add it to Transactions as an expense."""
        loan = self.get_object()
        paid = loan.payments.count()
        if paid >= loan.tenure_months:
            return Response({"error": "This loan is already fully paid."}, status=status.HTTP_400_BAD_REQUEST)
        m = loan_metrics(loan, paid)
        with db_transaction.atomic():
            tx = Transaction.objects.create(
                description=f"EMI {paid + 1}/{loan.tenure_months} - {loan.name}",
                category="Other", amount=m["emi"], type="expense",
                # dated on the EMI's due date (never in the future) so back-filling old EMIs
                # lands in the right month instead of inflating today's
                date=min(m["next_due_date"], date.today()),
            )
            LoanPayment.objects.create(
                loan=loan, due_date=m["next_due_date"], amount=m["emi"], transaction=tx
            )
        return self._respond(loan, status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="undo-payment")
    def undo_payment(self, request, pk=None):
        """Undo the most recent EMI payment (and its expense transaction)."""
        loan = self.get_object()
        last = loan.payments.order_by("-due_date").first()
        if not last:
            return Response({"error": "No payments to undo."}, status=status.HTTP_400_BAD_REQUEST)
        with db_transaction.atomic():
            if last.transaction_id:
                last.transaction.delete()
            last.delete()
        return self._respond(loan)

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


class RentalViewSet(viewsets.ModelViewSet):
    queryset = Rental.objects.all().order_by("-start_at")
    serializer_class = RentalSerializer

    @action(detail=True, methods=["post"], url_path="mark-returned")
    def mark_returned(self, request, pk=None):
        """End the rental now (the cost is then fixed up to this moment)."""
        rental = self.get_object()
        now = timezone.now()
        if rental.start_at > now:
            return Response({"error": "This rental hasn't started yet."}, status=status.HTTP_400_BAD_REQUEST)
        if rental.end_at and rental.end_at <= now:
            return Response({"error": "This rental has already ended."}, status=status.HTTP_400_BAD_REQUEST)
        rental.end_at = now
        rental.save(update_fields=["end_at"])
        return Response(self.get_serializer(rental).data)
