import json
from datetime import date

from django.db import transaction as db_transaction
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.response import Response
from .importers import parse_statement, mark_duplicates, ImportError_, MAX_ROWS
from .loan_calc import loan_metrics, add_months
from .rental_calc import rent_period_for_month
from .subscription_calc import renewal_for_month
from django.utils import timezone
from decimal import Decimal, InvalidOperation
from .models import Asset, SubscriptionPayment, RentalPayment, GoalContribution, Rental, LoanPayment, Account, Transaction, Goal, Loan, Subscription, Investment, MonthlyIncome, MonthlyExpense
from .serializers.account_serializer import AccountSerializer
from .serializers.transaction_serializer import TransactionSerializer
from api.serializers.goal_serializer import GoalSerializer
from .serializers.loan_serializer import LoanSerializer
from .serializers.rental_serializer import RentalSerializer
from .serializers.asset_serializer import AssetSerializer
from .serializers.subscription_serializer import SubscriptionSerializer
from .serializers.investment_serializer import InvestmentSerializer
from .serializers.monthlyIncome_serializer import MonthlyIncomeSerializer
from .serializers.monthlyExpense_serializer import MonthlyExpenseSerializer

class AccountViewSet(viewsets.ModelViewSet):
    queryset = Account.objects.all().order_by("-balance", "id")
    serializer_class = AccountSerializer

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

class TransactionViewSet(viewsets.ModelViewSet):
    queryset = Transaction.objects.all().order_by("-date", "-id")
    serializer_class = TransactionSerializer

    def get_queryset(self):
        """Optional filters: q (text), type, category, tag, date_from, date_to."""
        qs = super().get_queryset()
        if self.action != "list":
            return qs
        p = self.request.query_params
        if p.get("q"):
            qs = qs.filter(description__icontains=p["q"])
        if p.get("type") in ("income", "expense"):
            qs = qs.filter(type__iexact=p["type"])
        if p.get("category"):
            qs = qs.filter(category=p["category"])
        if p.get("tag"):
            qs = qs.filter(tags__icontains=p["tag"].strip().lower())
        for key, lookup in (("date_from", "date__gte"), ("date_to", "date__lte")):
            if p.get(key):
                try:
                    qs = qs.filter(**{lookup: date.fromisoformat(p[key])})
                except ValueError:
                    pass  # ignore a malformed date instead of erroring
        return qs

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
        if loan.closed_at:
            return Response({"error": "This loan is closed."}, status=status.HTTP_400_BAD_REQUEST)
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

    @action(detail=True, methods=["post"], url_path="close")
    def close_loan(self, request, pk=None):
        """Close/settle the whole loan now. History is kept; it leaves Must Pay."""
        loan = self.get_object()
        if loan.closed_at:
            return Response({"error": "Already closed."}, status=status.HTTP_400_BAD_REQUEST)
        loan.closed_at = date.today()
        loan.save(update_fields=["closed_at"])
        return self._respond(loan)

    @action(detail=True, methods=["post"], url_path="reopen")
    def reopen_loan(self, request, pk=None):
        loan = self.get_object()
        if not loan.closed_at:
            return Response({"error": "Not closed."}, status=status.HTTP_400_BAD_REQUEST)
        loan.closed_at = None
        loan.save(update_fields=["closed_at"])
        return self._respond(loan)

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
    queryset = Subscription.objects.all().order_by("id")
    serializer_class = SubscriptionSerializer

    def _month(self, request):
        try:
            y, m = str(request.data.get("month")).split("-")
            y, m = int(y), int(m)
            if 1 <= m <= 12:
                return y, m
        except ValueError:
            pass
        return None

    @action(detail=True, methods=["post"], url_path="mark-paid")
    def mark_paid(self, request, pk=None):
        """Record the renewal due in the given month ("YYYY-MM") as paid; adds a Subscriptions expense."""
        sub = self.get_object()
        if sub.cancelled_at:
            return Response({"error": "This subscription is cancelled."}, status=status.HTTP_400_BAD_REQUEST)
        if sub.paused_at:
            return Response({"error": "This subscription is paused. Resume it first."}, status=status.HTTP_400_BAD_REQUEST)
        ym = self._month(request)
        period = renewal_for_month(sub, *ym) if ym else None
        if not period:
            return Response({"error": "No renewal falls due in that month."}, status=status.HTTP_400_BAD_REQUEST)
        k, due = period
        if sub.payments.filter(due_date=due).exists():
            return Response({"error": "That renewal is already marked paid."}, status=status.HTTP_400_BAD_REQUEST)
        with db_transaction.atomic():
            tx = Transaction.objects.create(
                description=f"Subscription - {sub.name} ({due.strftime('%b %Y')})",
                category="Subscriptions", amount=sub.amount, type="expense",
                date=min(due, date.today()),
            )
            SubscriptionPayment.objects.create(
                subscription=sub, period_index=k, due_date=due, amount=sub.amount, transaction=tx
            )
        return Response(self.get_serializer(sub).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="undo-payment")
    def undo_payment(self, request, pk=None):
        sub = self.get_object()
        ym = self._month(request)
        period = renewal_for_month(sub, *ym) if ym else None
        payment = sub.payments.filter(due_date=period[1]).first() if period else None
        if not payment:
            return Response({"error": "No payment recorded for that month."}, status=status.HTTP_400_BAD_REQUEST)
        with db_transaction.atomic():
            if payment.transaction_id:
                payment.transaction.delete()
            payment.delete()
        return Response(self.get_serializer(sub).data)

    @action(detail=True, methods=["post"], url_path="cancel")
    def cancel(self, request, pk=None):
        """Cancel the subscription: no more renewals. History is kept."""
        sub = self.get_object()
        if sub.cancelled_at:
            return Response({"error": "Already cancelled."}, status=status.HTTP_400_BAD_REQUEST)
        sub.cancelled_at = date.today()
        sub.paused_at = None
        sub.save(update_fields=["cancelled_at", "paused_at"])
        return Response(self.get_serializer(sub).data)

    @action(detail=True, methods=["post"], url_path="pause")
    def pause(self, request, pk=None):
        """Pause renewals (e.g. between seasons). It leaves totals and payments until resumed."""
        sub = self.get_object()
        if sub.cancelled_at or sub.paused_at:
            return Response({"error": "Only an active subscription can be paused."}, status=status.HTTP_400_BAD_REQUEST)
        sub.paused_at = date.today()
        sub.save(update_fields=["paused_at"])
        return Response(self.get_serializer(sub).data)

    @action(detail=True, methods=["post"], url_path="resume")
    def resume(self, request, pk=None):
        """Resume a paused subscription. Billing restarts on the given date (default today)."""
        sub = self.get_object()
        if sub.cancelled_at or not sub.paused_at:
            return Response({"error": "Not paused."}, status=status.HTTP_400_BAD_REQUEST)
        raw = request.data.get("renewal_date")
        if raw:
            try:
                new_date = date.fromisoformat(str(raw))
            except ValueError:
                return Response({"error": "Enter the date as YYYY-MM-DD."}, status=status.HTTP_400_BAD_REQUEST)
        else:
            new_date = date.today()
        sub.paused_at = None
        sub.renewal_date = new_date
        sub.save(update_fields=["paused_at", "renewal_date"])
        return Response(self.get_serializer(sub).data)

    @action(detail=True, methods=["post"], url_path="reactivate")
    def reactivate(self, request, pk=None):
        sub = self.get_object()
        if not sub.cancelled_at:
            return Response({"error": "Not cancelled."}, status=status.HTTP_400_BAD_REQUEST)
        sub.cancelled_at = None
        sub.save(update_fields=["cancelled_at"])
        return Response(self.get_serializer(sub).data)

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

    def _month_from_request(self, request):
        try:
            y, m = str(request.data.get("month")).split("-")
            y, m = int(y), int(m)
            if 1 <= m <= 12:
                return y, m
        except ValueError:
            pass
        return None

    @action(detail=True, methods=["post"], url_path="mark-paid")
    def mark_paid(self, request, pk=None):
        """Record the rent due in the given month ("YYYY-MM") as paid; adds a Rent expense."""
        rental = self.get_object()
        ym = self._month_from_request(request)
        if not ym:
            return Response({"error": "month (YYYY-MM) is required."}, status=status.HTTP_400_BAD_REQUEST)
        period = rent_period_for_month(rental, *ym)
        if not period:
            return Response({"error": "No rent falls due in that month."}, status=status.HTTP_400_BAD_REQUEST)
        k, due = period
        if rental.payments.filter(period_index=k).exists():
            return Response({"error": "That month's rent is already marked paid."}, status=status.HTTP_400_BAD_REQUEST)
        with db_transaction.atomic():
            tx = Transaction.objects.create(
                description=f"Rent - {rental.name} ({due.strftime('%b %Y')})",
                category="Rent", amount=rental.rate_amount, type="expense",
                date=min(due, date.today()),
            )
            RentalPayment.objects.create(
                rental=rental, period_index=k, due_date=due, amount=rental.rate_amount, transaction=tx
            )
        return Response(self.get_serializer(rental).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="undo-payment")
    def undo_payment(self, request, pk=None):
        rental = self.get_object()
        ym = self._month_from_request(request)
        period = rent_period_for_month(rental, *ym) if ym else None
        payment = rental.payments.filter(period_index=period[0]).first() if period else None
        if not payment:
            return Response({"error": "No payment recorded for that month."}, status=status.HTTP_400_BAD_REQUEST)
        with db_transaction.atomic():
            if payment.transaction_id:
                payment.transaction.delete()
            payment.delete()
        return Response(self.get_serializer(rental).data)



class AssetViewSet(viewsets.ModelViewSet):
    queryset = Asset.objects.all().order_by("-current_value", "id")
    serializer_class = AssetSerializer
