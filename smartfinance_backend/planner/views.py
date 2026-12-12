from datetime import date
from decimal import Decimal, InvalidOperation

from django.db import transaction as db_transaction
from django.db.models import Sum
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from api.loan_calc import money
from api.models import Transaction

from .calc import budget_status, policy_due_in_month, retirement_projection
from .models import (
    CategoryBudget, CreditCard, DebtPayment, IncomeReceipt, IncomeSource, InsurancePayment,
    InsurancePolicy, NetWorthSnapshot, Person, PersonalDebt, RetirementPlan, Settlement,
    SharedExpense, TaxChecklistItem, TaxEntry, TaxPayment,
)
from .serializers import (
    CategoryBudgetSerializer, CreditCardSerializer, IncomeSourceSerializer,
    InsurancePolicySerializer, NetWorthSnapshotSerializer, PersonalDebtSerializer,
    PersonSerializer, RetirementPlanSerializer, SettlementSerializer, SharedExpenseSerializer,
    TaxChecklistSerializer, TaxEntrySerializer, TaxPaymentSerializer,
)


def _bad(message, code=status.HTTP_400_BAD_REQUEST):
    return Response({"error": message}, status=code)


def _decimal(value, allow_zero=False):
    try:
        d = Decimal(str(value))
    except (InvalidOperation, TypeError):
        return None
    if not d.is_finite() or d < 0 or (d == 0 and not allow_zero) or d >= Decimal("100000000000"):
        return None
    return d.quantize(Decimal("0.01"))


def _month(request):
    """Parse request.data['month'] ('YYYY-MM') or default to the current month."""
    raw = request.data.get("month")
    if not raw:
        t = date.today()
        return t.year, t.month
    try:
        y, m = str(raw).split("-")
        y, m = int(y), int(m)
        if 1 <= m <= 12 and 2000 <= y <= 2100:
            return y, m
    except ValueError:
        pass
    return None


# ---------- budgets ----------
class CategoryBudgetViewSet(viewsets.ModelViewSet):
    queryset = CategoryBudget.objects.all().order_by("category")
    serializer_class = CategoryBudgetSerializer

    @action(detail=False, methods=["get"], url_path="status")
    def budget_status(self, request):
        raw = request.query_params.get("month", "")
        try:
            y, m = (int(x) for x in raw.split("-"))
            assert 1 <= m <= 12
        except (ValueError, AssertionError):
            t = date.today()
            y, m = t.year, t.month
        return Response(budget_status(y, m))


# ---------- credit cards ----------
class CreditCardViewSet(viewsets.ModelViewSet):
    queryset = CreditCard.objects.all().order_by("id")
    serializer_class = CreditCardSerializer

    @action(detail=True, methods=["post"], url_path="record-payment")
    def record_payment(self, request, pk=None):
        """You paid (part of) the card bill: lowers the outstanding amount.
        No transaction is created - the spends were already recorded when you made them."""
        card = self.get_object()
        amount = _decimal(request.data.get("amount"))
        if amount is None:
            return _bad("Enter a valid amount.")
        if amount > card.outstanding:
            return _bad("That is more than the outstanding amount.")
        card.outstanding -= amount
        card.save(update_fields=["outstanding"])
        return Response(self.get_serializer(card).data)


# ---------- insurance ----------
class InsurancePolicyViewSet(viewsets.ModelViewSet):
    queryset = InsurancePolicy.objects.all().order_by("id")
    serializer_class = InsurancePolicySerializer

    @action(detail=True, methods=["post"], url_path="mark-paid")
    def mark_paid(self, request, pk=None):
        policy = self.get_object()
        if policy.cancelled_at:
            return _bad("This policy is cancelled.")
        ym = _month(request)
        due = policy_due_in_month(policy, *ym) if ym else None
        if not due:
            return _bad("No premium falls due in that month.")
        if policy.payments.filter(due_date=due).exists():
            return _bad("That premium is already marked paid.")
        with db_transaction.atomic():
            tx = Transaction.objects.create(
                description=f"Insurance - {policy.name} ({due.strftime('%b %Y')})",
                category="Insurance", amount=policy.premium_amount, type="expense",
                date=min(due, date.today()),
            )
            InsurancePayment.objects.create(
                policy=policy, due_date=due, amount=policy.premium_amount, transaction=tx
            )
        return Response(self.get_serializer(policy).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="undo-payment")
    def undo_payment(self, request, pk=None):
        policy = self.get_object()
        ym = _month(request)
        due = policy_due_in_month(policy, *ym) if ym else None
        payment = policy.payments.filter(due_date=due).first() if due else None
        if not payment:
            return _bad("No payment recorded for that month.")
        with db_transaction.atomic():
            if payment.transaction_id:
                payment.transaction.delete()
            payment.delete()
        return Response(self.get_serializer(policy).data)

    @action(detail=True, methods=["post"], url_path="cancel")
    def cancel(self, request, pk=None):
        policy = self.get_object()
        if policy.cancelled_at:
            return _bad("Already cancelled.")
        policy.cancelled_at = date.today()
        policy.save(update_fields=["cancelled_at"])
        return Response(self.get_serializer(policy).data)

    @action(detail=True, methods=["post"], url_path="reactivate")
    def reactivate(self, request, pk=None):
        policy = self.get_object()
        if not policy.cancelled_at:
            return _bad("Not cancelled.")
        policy.cancelled_at = None
        policy.save(update_fields=["cancelled_at"])
        return Response(self.get_serializer(policy).data)


# ---------- income ----------
INCOME_CATEGORY = {
    "Salary": "Salary", "Freelance": "Freelance", "Business": "Business",
    "Rent": "Other", "Interest": "Investment", "Other": "Other",
}


class IncomeSourceViewSet(viewsets.ModelViewSet):
    queryset = IncomeSource.objects.all().order_by("-active", "id")
    serializer_class = IncomeSourceSerializer

    @action(detail=True, methods=["post"], url_path="receive")
    def receive(self, request, pk=None):
        """Mark this month's (or the given month's) income as received; adds an income transaction."""
        src = self.get_object()
        ym = _month(request)
        if not ym:
            return _bad("month must be YYYY-MM.")
        month = date(ym[0], ym[1], 1)
        if src.receipts.filter(month=month).exists():
            return _bad("Already marked received for that month.")
        amount = src.amount if src.frequency == "monthly" else None
        if amount is None:  # yearly source: the full amount arrives once, the user confirms the month
            amount = src.amount
        override = request.data.get("amount")
        if override not in (None, ""):
            amount = _decimal(override)
            if amount is None:
                return _bad("Enter a valid amount.")
        day = min(src.pay_day or 1, 28)
        with db_transaction.atomic():
            tx = Transaction.objects.create(
                description=f"Income - {src.name} ({month.strftime('%b %Y')})",
                category=INCOME_CATEGORY[src.source_type], amount=amount, type="income",
                date=min(date(month.year, month.month, day), date.today()),
            )
            IncomeReceipt.objects.create(source=src, month=month, amount=amount, transaction=tx)
        return Response(self.get_serializer(src).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="undo-receipt")
    def undo_receipt(self, request, pk=None):
        src = self.get_object()
        ym = _month(request)
        receipt = src.receipts.filter(month=date(ym[0], ym[1], 1)).first() if ym else None
        if not receipt:
            return _bad("Nothing recorded for that month.")
        with db_transaction.atomic():
            if receipt.transaction_id:
                receipt.transaction.delete()
            receipt.delete()
        return Response(self.get_serializer(src).data)

    @action(detail=False, methods=["get"], url_path="summary")
    def summary(self, request):
        t = date.today()
        sources = IncomeSource.objects.filter(active=True)
        expected = sum(
            (s.amount if s.frequency == "monthly" else s.amount / 12 for s in sources), Decimal("0")
        )
        received = IncomeReceipt.objects.filter(
            month=date(t.year, t.month, 1)
        ).aggregate(t=Sum("amount"))["t"] or Decimal("0")
        return Response({"expected_monthly": money(expected), "received_this_month": money(received)})


# ---------- money lent / borrowed ----------
class PersonalDebtViewSet(viewsets.ModelViewSet):
    queryset = PersonalDebt.objects.all().order_by("-date", "-id")
    serializer_class = PersonalDebtSerializer

    def _remaining(self, debt):
        paid = debt.payments.aggregate(t=Sum("amount"))["t"] or Decimal("0")
        return debt.amount - paid

    @action(detail=True, methods=["post"], url_path="add-payment")
    def add_payment(self, request, pk=None):
        debt = self.get_object()
        amount = _decimal(request.data.get("amount"))
        if amount is None:
            return _bad("Enter a valid amount.")
        if amount > self._remaining(debt):
            return _bad("That is more than what is left to settle.")
        DebtPayment.objects.create(debt=debt, amount=amount)
        return Response(self.get_serializer(debt).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="settle")
    def settle(self, request, pk=None):
        debt = self.get_object()
        left = self._remaining(debt)
        if left <= 0:
            return _bad("Already settled.")
        DebtPayment.objects.create(debt=debt, amount=left)
        return Response(self.get_serializer(debt).data)

    @action(detail=False, methods=["get"], url_path="summary")
    def summary(self, request):
        to_get = to_pay = Decimal("0")
        for d in PersonalDebt.objects.prefetch_related("payments"):
            left = max(d.amount - sum((p.amount for p in d.payments.all()), Decimal("0")), Decimal("0"))
            if d.direction == "lent":
                to_get += left
            else:
                to_pay += left
        return Response({"to_receive": money(to_get), "to_pay": money(to_pay)})


# ---------- tax ----------
TAX_LIMITS = {"80C": 150000, "80CCD1B": 50000, "80D": 25000}
DEFAULT_CHECKLIST = [
    "Collect Form 16 from employer",
    "Check Form 26AS / AIS for TDS and income",
    "Gather investment proofs (80C, 80D, NPS)",
    "Gather rent receipts / home loan interest certificate",
    "Report interest income (savings, FD, RD)",
    "Choose old vs new tax regime",
    "File the return and e-verify it",
]


def _fy_filter(qs, request):
    fy = request.query_params.get("fy")
    return qs.filter(financial_year=fy) if fy else qs


class TaxEntryViewSet(viewsets.ModelViewSet):
    queryset = TaxEntry.objects.all()
    serializer_class = TaxEntrySerializer

    def get_queryset(self):
        qs = super().get_queryset()
        return _fy_filter(qs, self.request) if self.action == "list" else qs


class TaxPaymentViewSet(viewsets.ModelViewSet):
    queryset = TaxPayment.objects.all()
    serializer_class = TaxPaymentSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        return _fy_filter(qs, self.request) if self.action == "list" else qs


class TaxChecklistViewSet(viewsets.ModelViewSet):
    queryset = TaxChecklistItem.objects.all()
    serializer_class = TaxChecklistSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        return _fy_filter(qs, self.request) if self.action == "list" else qs

    @action(detail=False, methods=["post"], url_path="seed")
    def seed(self, request):
        fy = request.data.get("financial_year", "")
        ser = TaxEntrySerializer()
        try:
            ser.validate_financial_year(fy)
        except Exception:
            return _bad("Use the form 2025-26.")
        if not TaxChecklistItem.objects.filter(financial_year=fy).exists():
            TaxChecklistItem.objects.bulk_create(
                [TaxChecklistItem(financial_year=fy, label=l) for l in DEFAULT_CHECKLIST]
            )
        return Response(TaxChecklistSerializer(TaxChecklistItem.objects.filter(financial_year=fy), many=True).data)


class TaxSummaryView(APIView):
    def get(self, request):
        fy = request.query_params.get("fy", "")
        sections = []
        for key, limit in TAX_LIMITS.items():
            used = TaxEntry.objects.filter(financial_year=fy, section=key).aggregate(t=Sum("amount"))["t"] or Decimal("0")
            sections.append({
                "section": key, "limit": limit, "used": money(used),
                "remaining": money(max(Decimal(limit) - used, Decimal("0"))),
                "over_limit": used > limit,
            })
        other = TaxEntry.objects.filter(financial_year=fy, section="Other").aggregate(t=Sum("amount"))["t"] or Decimal("0")
        paid = {
            r["kind"]: money(r["t"])
            for r in TaxPayment.objects.filter(financial_year=fy).values("kind").annotate(t=Sum("amount"))
        }
        return Response({
            "financial_year": fy, "sections": sections, "other_deductions": money(other),
            "tax_paid_by_kind": paid, "tax_paid_total": money(sum(paid.values(), Decimal("0"))),
        })


# ---------- retirement ----------
class RetirementView(APIView):
    def _plan(self):
        plan = RetirementPlan.objects.first()
        return plan or RetirementPlan.objects.create()

    def get(self, request):
        plan = self._plan()
        return Response({"plan": RetirementPlanSerializer(plan).data, "result": retirement_projection(plan)})

    def put(self, request):
        plan = self._plan()
        ser = RetirementPlanSerializer(plan, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        plan.refresh_from_db()
        return Response({"plan": RetirementPlanSerializer(plan).data, "result": retirement_projection(plan)})


# ---------- people & shared expenses ----------
class PersonViewSet(viewsets.ModelViewSet):
    queryset = Person.objects.all().order_by("name")
    serializer_class = PersonSerializer


class SharedExpenseViewSet(viewsets.ModelViewSet):
    queryset = SharedExpense.objects.prefetch_related("participants").select_related("paid_by")
    serializer_class = SharedExpenseSerializer


class SettlementViewSet(viewsets.ModelViewSet):
    queryset = Settlement.objects.select_related("person")
    serializer_class = SettlementSerializer


# ---------- net worth history ----------
class NetWorthHistoryView(APIView):
    def get(self, request):
        return Response(NetWorthSnapshotSerializer(NetWorthSnapshot.objects.all(), many=True).data)
