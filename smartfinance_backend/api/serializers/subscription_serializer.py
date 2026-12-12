from datetime import date
from decimal import Decimal

from rest_framework import serializers

from ..loan_calc import add_months, money
from ..models import Subscription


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

    class Meta:
        model = Subscription
        fields = [
            "id", "name", "plan_name", "category", "billing_cycle", "amount", "renewal_date",
            "monthly_cost", "yearly_cost", "next_renewal", "days_to_renewal",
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
        return next_renewal(o)

    def get_days_to_renewal(self, o):
        return (next_renewal(o) - date.today()).days
