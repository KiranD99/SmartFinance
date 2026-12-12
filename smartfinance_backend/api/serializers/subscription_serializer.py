from datetime import date
from decimal import Decimal

from rest_framework import serializers

from ..loan_calc import add_months, money
from ..models import Subscription
from ..subscription_calc import renewal_for_month


def next_renewal(sub, today=None):
    """First renewal on/after today, stepping from the stored date by the billing cycle."""
    today = today or date.today()
    step = 1 if sub.billing_cycle == "monthly" else 12
    n = 0
    d = sub.renewal_date
    while d < today and n < 2000:
        n += 1
        d = add_months(sub.renewal_date, step * n)  # from the anchor, so day-of-month never drifts
    return d


class SubscriptionSerializer(serializers.ModelSerializer):
    monthly_cost = serializers.SerializerMethodField()
    yearly_cost = serializers.SerializerMethodField()
    next_renewal = serializers.SerializerMethodField()
    days_to_renewal = serializers.SerializerMethodField()
    status = serializers.SerializerMethodField()
    payment_schedule = serializers.SerializerMethodField()
    payments = serializers.SerializerMethodField()

    class Meta:
        model = Subscription
        read_only_fields = ["cancelled_at", "paused_at"]
        fields = [
            "id", "name", "plan_name", "category", "billing_cycle", "amount", "renewal_date",
            "monthly_cost", "yearly_cost", "next_renewal", "days_to_renewal",
            "cancelled_at", "paused_at", "status", "payment_schedule", "payments",
        ]

    def validate_name(self, v):
        v = v.strip()
        if not v:
            raise serializers.ValidationError("Platform name is required.")
        return v

    def validate_amount(self, v):
        if v <= 0:
            raise serializers.ValidationError("Amount must be greater than 0.")
        return v

    def get_monthly_cost(self, o):
        return money(o.amount if o.billing_cycle == "monthly" else Decimal(o.amount) / 12)

    def get_yearly_cost(self, o):
        return money(Decimal(o.amount) * (12 if o.billing_cycle == "monthly" else 1))

    def get_next_renewal(self, o):
        return None if (o.cancelled_at or o.paused_at) else next_renewal(o)

    def get_days_to_renewal(self, o):
        return None if (o.cancelled_at or o.paused_at) else (next_renewal(o) - date.today()).days

    def get_status(self, o):
        return "Cancelled" if o.cancelled_at else "Paused" if o.paused_at else "Active"

    def get_payment_schedule(self, o):
        """Renewals falling this month and next month, with paid status (none once cancelled)."""
        if o.cancelled_at or o.paused_at:
            return []
        today = date.today()
        out = []
        for offset in (0, 1):
            d = add_months(date(today.year, today.month, 1), offset)
            period = renewal_for_month(o, d.year, d.month)
            if period:
                k, due = period
                out.append({
                    "month": f"{d.year:04d}-{d.month:02d}",
                    "due_date": due,
                    "amount": money(o.amount),
                    "paid": o.payments.filter(due_date=due).exists(),
                })
        return out

    def get_payments(self, o):
        return [
            {"id": p.id, "due_date": p.due_date, "paid_on": p.paid_on, "amount": p.amount}
            for p in o.payments.order_by("-due_date")[:12]
        ]
