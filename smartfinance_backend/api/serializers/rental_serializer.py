from rest_framework import serializers

from ..models import Rental
from ..rental_calc import rental_metrics


class RentalSerializer(serializers.ModelSerializer):
    status = serializers.SerializerMethodField()
    periods_billed = serializers.SerializerMethodField()
    cost_to_date = serializers.SerializerMethodField()
    next_billing = serializers.SerializerMethodField()
    monthly_equivalent = serializers.SerializerMethodField()
    duration_hours = serializers.SerializerMethodField()

    class Meta:
        model = Rental
        fields = [
            "id", "name", "category", "provider", "rate_amount", "rate_unit",
            "start_at", "end_at", "deposit", "deposit_refunded", "notes",
            "status", "periods_billed", "cost_to_date", "next_billing",
            "monthly_equivalent", "duration_hours",
        ]

    def validate_name(self, v):
        v = v.strip()
        if not v:
            raise serializers.ValidationError("Name is required.")
        return v

    def validate_rate_amount(self, v):
        if v <= 0:
            raise serializers.ValidationError("Rate must be greater than 0.")
        return v

    def validate_deposit(self, v):
        if v < 0:
            raise serializers.ValidationError("Deposit can't be negative.")
        return v

    def validate(self, data):
        start = data.get("start_at", getattr(self.instance, "start_at", None))
        end = data.get("end_at", getattr(self.instance, "end_at", None))
        if start and end and end <= start:
            raise serializers.ValidationError({"end_at": "End must be after the start."})
        return data

    def _m(self, obj):
        cache = self.context.setdefault("_rental_metrics", {})
        if obj.pk not in cache:
            cache[obj.pk] = rental_metrics(obj)
        return cache[obj.pk]

    def get_status(self, o): return self._m(o)["status"]
    def get_periods_billed(self, o): return self._m(o)["periods_billed"]
    def get_cost_to_date(self, o): return self._m(o)["cost_to_date"]
    def get_next_billing(self, o): return self._m(o)["next_billing"]
    def get_monthly_equivalent(self, o): return self._m(o)["monthly_equivalent"]
    def get_duration_hours(self, o): return self._m(o)["duration_hours"]
