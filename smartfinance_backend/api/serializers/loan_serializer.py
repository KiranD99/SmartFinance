from rest_framework import serializers

from ..loan_calc import loan_metrics
from ..models import Loan


class LoanSerializer(serializers.ModelSerializer):
    # Calculated, read-only
    emi = serializers.SerializerMethodField()
    total_payable = serializers.SerializerMethodField()
    total_interest = serializers.SerializerMethodField()
    emis_paid = serializers.SerializerMethodField()
    emis_remaining = serializers.SerializerMethodField()
    progress_percent = serializers.SerializerMethodField()
    outstanding = serializers.SerializerMethodField()
    next_due_date = serializers.SerializerMethodField()
    days_to_due = serializers.SerializerMethodField()
    status = serializers.SerializerMethodField()
    end_date = serializers.SerializerMethodField()
    total_cost = serializers.SerializerMethodField()
    payments = serializers.SerializerMethodField()

    class Meta:
        model = Loan
        read_only_fields = ["closed_at"]
        fields = [
            "id", "name", "lender", "loan_type", "principal", "interest_rate",
            "interest_type", "tenure_months", "start_date", "first_emi_date", "emi_override",
            "emi", "total_payable", "total_interest", "emis_paid", "emis_remaining",
            "progress_percent", "outstanding", "next_due_date", "days_to_due",
            "status", "end_date", "item_name", "no_cost_emi", "processing_fee", "total_cost",
            "closed_at", "payments",
        ]

    def _m(self, obj):
        # Cache per object so the 11 calculated fields share one computation.
        cache = self.context.setdefault("_loan_metrics", {})
        if obj.pk not in cache:
            cache[obj.pk] = loan_metrics(obj, obj.payments.count())
        return cache[obj.pk]

    def validate_principal(self, v):
        if v <= 0:
            raise serializers.ValidationError("Must be greater than 0.")
        return v

    def validate_interest_rate(self, v):
        if v < 0 or v > 100:
            raise serializers.ValidationError("Enter an annual rate between 0 and 100.")
        return v

    def validate_tenure_months(self, v):
        if v < 1 or v > 600:
            raise serializers.ValidationError("Tenure must be between 1 and 600 months.")
        return v

    def validate_processing_fee(self, v):
        if v < 0:
            raise serializers.ValidationError("Fee can't be negative.")
        return v

    def validate(self, data):
        # A no-cost EMI has no interest, whatever rate was typed.
        if data.get("no_cost_emi", getattr(self.instance, "no_cost_emi", False)):
            data["interest_rate"] = 0
        return data

    def validate_emi_override(self, v):
        if v is not None and v <= 0:
            raise serializers.ValidationError("Must be greater than 0.")
        return v

    def get_emi(self, o): return self._m(o)["emi"]
    def get_total_payable(self, o): return self._m(o)["total_payable"]
    def get_total_interest(self, o): return self._m(o)["total_interest"]
    def get_emis_paid(self, o): return self._m(o)["emis_paid"]
    def get_emis_remaining(self, o): return self._m(o)["emis_remaining"]
    def get_progress_percent(self, o): return self._m(o)["progress_percent"]
    def get_outstanding(self, o): return self._m(o)["outstanding"]
    def get_next_due_date(self, o): return self._m(o)["next_due_date"]
    def get_days_to_due(self, o): return self._m(o)["days_to_due"]
    def get_status(self, o): return self._m(o)["status"]
    def get_end_date(self, o): return self._m(o)["end_date"]
    def get_payments(self, o):
        return [
            {"id": p.id, "due_date": p.due_date, "paid_on": p.paid_on, "amount": p.amount}
            for p in o.payments.order_by("-due_date")[:12]
        ]

    def get_total_cost(self, o):
        # everything you pay out: all EMIs + one-off processing fee
        return self._m(o)["total_payable"] + o.processing_fee
