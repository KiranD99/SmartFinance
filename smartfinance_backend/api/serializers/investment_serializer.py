from rest_framework import serializers

from ..loan_calc import money
from ..models import Investment


class InvestmentSerializer(serializers.ModelSerializer):
    value_now = serializers.SerializerMethodField()
    gain = serializers.SerializerMethodField()
    gain_percent = serializers.SerializerMethodField()

    class Meta:
        model = Investment
        fields = [
            "id", "name_of_investment", "investment_type", "amount", "date_of_investment",
            "return_rate", "current_value", "units", "monthly_sip", "maturity_date", "notes",
            "value_now", "gain", "gain_percent",
        ]

    def validate_name_of_investment(self, v):
        v = v.strip()
        if not v:
            raise serializers.ValidationError("Name is required.")
        return v

    def validate_amount(self, v):
        if v <= 0:
            raise serializers.ValidationError("Amount must be greater than 0.")
        return v

    def validate_current_value(self, v):
        if v is not None and v < 0:
            raise serializers.ValidationError("Value can't be negative.")
        return v

    def get_value_now(self, o):
        """Current value if you've entered one, otherwise the amount invested."""
        return money(o.current_value if o.current_value is not None else o.amount)

    def get_gain(self, o):
        if o.current_value is None:
            return None
        return money(o.current_value - o.amount)

    def get_gain_percent(self, o):
        if o.current_value is None:
            return None
        return round(float((o.current_value - o.amount) / o.amount * 100), 1)
