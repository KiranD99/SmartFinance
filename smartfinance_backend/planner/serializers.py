from datetime import date
from decimal import Decimal

from rest_framework import serializers

from api.loan_calc import add_months, money
from api.models import Transaction

from .calc import next_day_of_month, person_balance, policy_due_in_month, share_each
from .models import (
    CategoryBudget, CreditCard, DebtPayment, IncomeReceipt, IncomeSource, InsurancePayment,
    InsurancePolicy, NetWorthSnapshot, Person, PersonalDebt, RetirementPlan, Settlement,
    SharedExpense, TaxChecklistItem, TaxEntry, TaxPayment,
)

EXPENSE_CATEGORIES = [
    c for c, _ in Transaction.CATEGORY_CHOICES
    if c not in ("Salary", "Freelance", "Business", "Investment", "Gift")
]


def _positive(value, label="Amount"):
    if value <= 0:
        raise serializers.ValidationError(f"{label} must be greater than 0.")
    return value


def _day(value):
    if value is not None and not (1 <= value <= 28):
        raise serializers.ValidationError("Enter a day between 1 and 28.")
    return value


class CategoryBudgetSerializer(serializers.ModelSerializer):
    class Meta:
        model = CategoryBudget
        fields = ["id", "category", "monthly_limit"]

    def validate_category(self, v):
        if v not in EXPENSE_CATEGORIES:
            raise serializers.ValidationError("Choose an expense category.")
        return v

    def validate_monthly_limit(self, v):
        return _positive(v, "Limit")


class CreditCardSerializer(serializers.ModelSerializer):
    available = serializers.SerializerMethodField()
    utilization_percent = serializers.SerializerMethodField()
    utilization_state = serializers.SerializerMethodField()
    next_statement_date = serializers.SerializerMethodField()
    next_due_date = serializers.SerializerMethodField()
    days_to_due = serializers.SerializerMethodField()

    class Meta:
        model = CreditCard
        fields = [
            "id", "name", "bank", "last4", "credit_limit", "outstanding", "statement_day",
            "due_day", "notes", "available", "utilization_percent", "utilization_state",
            "next_statement_date", "next_due_date", "days_to_due",
        ]

    def validate_name(self, v):
        v = v.strip()
        if not v:
            raise serializers.ValidationError("Name is required.")
        return v

    def validate_last4(self, v):
        if v and not (v.isdigit() and len(v) == 4):
            raise serializers.ValidationError("Enter exactly the last 4 digits, or leave empty.")
        return v

    def validate_credit_limit(self, v):
        return _positive(v, "Limit")

    def validate_outstanding(self, v):
        if v < 0:
            raise serializers.ValidationError("Can't be negative.")
        return v

    validate_statement_day = lambda self, v: _day(v)  # noqa: E731
    validate_due_day = lambda self, v: _day(v)  # noqa: E731

    def get_available(self, o):
        return money(o.credit_limit - o.outstanding)

    def get_utilization_percent(self, o):
        return round(float(o.outstanding / o.credit_limit * 100), 1) if o.credit_limit else 0

    def get_utilization_state(self, o):
        p = self.get_utilization_percent(o)
        return "high" if p > 70 else "watch" if p > 30 else "good"

    def get_next_statement_date(self, o):
        return next_day_of_month(o.statement_day)

    def get_next_due_date(self, o):
        return next_day_of_month(o.due_day)

    def get_days_to_due(self, o):
        d = next_day_of_month(o.due_day)
        return (d - date.today()).days if d else None


class InsurancePolicySerializer(serializers.ModelSerializer):
    status = serializers.SerializerMethodField()
    payment_schedule = serializers.SerializerMethodField()
    payments = serializers.SerializerMethodField()
    yearly_premium = serializers.SerializerMethodField()
    days_to_end = serializers.SerializerMethodField()

    class Meta:
        model = InsurancePolicy
        read_only_fields = ["cancelled_at"]
        fields = [
            "id", "name", "policy_type", "insurer", "holder", "cover_amount", "premium_amount",
            "frequency", "first_due_date", "end_date", "cancelled_at", "status",
            "payment_schedule", "payments", "yearly_premium", "days_to_end",
        ]

    def validate_name(self, v):
        v = v.strip()
        if not v:
            raise serializers.ValidationError("Name is required.")
        return v

    def validate_premium_amount(self, v):
        return _positive(v, "Premium")

    def validate_cover_amount(self, v):
        if v is not None and v <= 0:
            raise serializers.ValidationError("Cover must be greater than 0.")
        return v

    def get_status(self, o):
        if o.cancelled_at:
            return "Cancelled"
        if o.end_date and o.end_date < date.today():
            return "Expired"
        return "Active"

    def get_yearly_premium(self, o):
        return money(o.premium_amount * 12 / InsurancePolicy.STEP_MONTHS[o.frequency])

    def get_days_to_end(self, o):
        return (o.end_date - date.today()).days if o.end_date else None

    def get_payment_schedule(self, o):
        if self.get_status(o) != "Active":
            return []
        today = date.today()
        out = []
        for offset in (0, 1):
            d = add_months(date(today.year, today.month, 1), offset)
            due = policy_due_in_month(o, d.year, d.month)
            if due:
                out.append({
                    "month": f"{d.year:04d}-{d.month:02d}", "due_date": due,
                    "amount": money(o.premium_amount),
                    "paid": o.payments.filter(due_date=due).exists(),
                })
        return out

    def get_payments(self, o):
        return [{"id": p.id, "due_date": p.due_date, "paid_on": p.paid_on, "amount": p.amount}
                for p in o.payments.all()[:12]]


class IncomeSourceSerializer(serializers.ModelSerializer):
    monthly_equivalent = serializers.SerializerMethodField()
    received_this_month = serializers.SerializerMethodField()
    receipts = serializers.SerializerMethodField()

    class Meta:
        model = IncomeSource
        fields = [
            "id", "name", "source_type", "amount", "frequency", "pay_day", "active",
            "monthly_equivalent", "received_this_month", "receipts",
        ]

    def validate_name(self, v):
        v = v.strip()
        if not v:
            raise serializers.ValidationError("Name is required.")
        return v

    def validate_amount(self, v):
        return _positive(v)

    validate_pay_day = lambda self, v: _day(v)  # noqa: E731

    def get_monthly_equivalent(self, o):
        return money(o.amount if o.frequency == "monthly" else o.amount / 12)

    def get_received_this_month(self, o):
        today = date.today()
        return o.receipts.filter(month=date(today.year, today.month, 1)).exists()

    def get_receipts(self, o):
        return [{"id": r.id, "month": r.month, "amount": r.amount, "received_on": r.received_on}
                for r in o.receipts.all()[:12]]


class PersonalDebtSerializer(serializers.ModelSerializer):
    paid = serializers.SerializerMethodField()
    remaining = serializers.SerializerMethodField()
    status = serializers.SerializerMethodField()
    payments = serializers.SerializerMethodField()

    class Meta:
        model = PersonalDebt
        fields = [
            "id", "person", "direction", "amount", "date", "due_date", "note",
            "paid", "remaining", "status", "payments",
        ]

    def validate_person(self, v):
        v = v.strip()
        if not v:
            raise serializers.ValidationError("Name is required.")
        return v

    def validate_amount(self, v):
        return _positive(v)

    def get_paid(self, o):
        return money(sum((p.amount for p in o.payments.all()), Decimal("0")))

    def get_remaining(self, o):
        return max(money(o.amount - self.get_paid(o)), Decimal("0.00"))

    def get_status(self, o):
        if self.get_remaining(o) <= 0:
            return "Settled"
        if o.due_date and o.due_date < date.today():
            return "Overdue"
        return "Open"

    def get_payments(self, o):
        return [{"id": p.id, "amount": p.amount, "date": p.date} for p in o.payments.all()[:20]]


class TaxEntrySerializer(serializers.ModelSerializer):
    class Meta:
        model = TaxEntry
        fields = ["id", "financial_year", "section", "description", "amount", "date"]

    def validate_amount(self, v):
        return _positive(v)

    def validate_financial_year(self, v):
        import re
        if not re.fullmatch(r"\d{4}-\d{2}", v):
            raise serializers.ValidationError("Use the form 2025-26.")
        return v


class TaxPaymentSerializer(TaxEntrySerializer):
    class Meta:
        model = TaxPayment
        fields = ["id", "financial_year", "kind", "amount", "date", "note"]


class TaxChecklistSerializer(serializers.ModelSerializer):
    class Meta:
        model = TaxChecklistItem
        fields = ["id", "financial_year", "label", "done"]


class RetirementPlanSerializer(serializers.ModelSerializer):
    class Meta:
        model = RetirementPlan
        exclude = ["id"]

    def validate(self, data):
        cur = data.get("current_age", getattr(self.instance, "current_age", 30))
        ret = data.get("retirement_age", getattr(self.instance, "retirement_age", 60))
        life = data.get("life_expectancy", getattr(self.instance, "life_expectancy", 85))
        if not (18 <= cur <= 100):
            raise serializers.ValidationError({"current_age": "Enter an age between 18 and 100."})
        if ret < cur:
            raise serializers.ValidationError({"retirement_age": "Must be at least your current age."})
        if life <= ret or life > 110:
            raise serializers.ValidationError({"life_expectancy": "Must be after retirement and at most 110."})
        for f in ("inflation_percent", "return_percent"):
            v = data.get(f)
            if v is not None and not (0 <= v <= 30):
                raise serializers.ValidationError({f: "Enter a percentage between 0 and 30."})
        return data


class PersonSerializer(serializers.ModelSerializer):
    balance = serializers.SerializerMethodField()

    class Meta:
        model = Person
        fields = ["id", "name", "relation", "is_dependent", "monthly_support", "notes", "balance"]

    def validate_name(self, v):
        v = v.strip()
        if not v:
            raise serializers.ValidationError("Name is required.")
        return v

    def validate_monthly_support(self, v):
        if v < 0:
            raise serializers.ValidationError("Can't be negative.")
        return v

    def get_balance(self, o):
        return person_balance(o)


class SharedExpenseSerializer(serializers.ModelSerializer):
    participants = serializers.PrimaryKeyRelatedField(many=True, queryset=Person.objects.all(), required=False)
    share_each = serializers.SerializerMethodField()
    paid_by_name = serializers.SerializerMethodField()
    participant_names = serializers.SerializerMethodField()

    class Meta:
        model = SharedExpense
        fields = [
            "id", "description", "amount", "date", "paid_by", "participants",
            "share_each", "paid_by_name", "participant_names",
        ]

    def validate_amount(self, v):
        return _positive(v)

    def validate(self, data):
        parts = data.get("participants")
        paid_by = data.get("paid_by")
        if self.instance is None and not parts and not paid_by:
            raise serializers.ValidationError({"participants": "Choose who shares this expense."})
        return data

    def get_share_each(self, o):
        return share_each(o)

    def get_paid_by_name(self, o):
        return o.paid_by.name if o.paid_by else "You"

    def get_participant_names(self, o):
        return [p.name for p in o.participants.all()]


class SettlementSerializer(serializers.ModelSerializer):
    person_name = serializers.SerializerMethodField()

    class Meta:
        model = Settlement
        fields = ["id", "person", "person_name", "amount", "date", "note"]

    def validate_amount(self, v):
        if v == 0:
            raise serializers.ValidationError("Amount can't be 0.")
        return v

    def get_person_name(self, o):
        return o.person.name


class NetWorthSnapshotSerializer(serializers.ModelSerializer):
    class Meta:
        model = NetWorthSnapshot
        fields = ["date", "assets", "bank_balances", "investments", "receivables", "liabilities", "net_worth"]
