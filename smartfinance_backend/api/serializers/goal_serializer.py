import math
from datetime import date
from decimal import Decimal

from rest_framework import serializers

from api.models import Goal, GoalContribution
from ..loan_calc import money


class GoalContributionSerializer(serializers.ModelSerializer):
    class Meta:
        model = GoalContribution
        fields = ["id", "amount", "date", "note"]


class GoalSerializer(serializers.ModelSerializer):
    progress_percent = serializers.SerializerMethodField()
    remaining_amount = serializers.SerializerMethodField()
    days_left = serializers.SerializerMethodField()
    monthly_needed = serializers.SerializerMethodField()
    status = serializers.SerializerMethodField()
    contributions = serializers.SerializerMethodField()

    class Meta:
        model = Goal
        fields = [
            "id", "name", "target_amount", "saved_amount", "deadline", "category", "notes",
            "is_halted", "progress_percent", "remaining_amount", "days_left",
            "monthly_needed", "status", "contributions",
        ]

    def validate_name(self, v):
        v = v.strip()
        if not v:
            raise serializers.ValidationError("Name is required.")
        return v

    def validate_target_amount(self, v):
        if v <= 0:
            raise serializers.ValidationError("Target must be greater than 0.")
        return v

    def validate_saved_amount(self, v):
        if v < 0:
            raise serializers.ValidationError("Saved amount can't be negative.")
        return v

    def get_progress_percent(self, obj):
        if obj.target_amount == 0:
            return 0
        return round((obj.saved_amount / obj.target_amount) * 100, 1)

    def get_remaining_amount(self, obj):
        return max(obj.target_amount - obj.saved_amount, Decimal("0"))

    def get_days_left(self, obj):
        return (obj.deadline - date.today()).days if obj.deadline else None

    def get_monthly_needed(self, obj):
        """Amount to save per month to hit the target by the deadline."""
        remaining = obj.target_amount - obj.saved_amount
        if not obj.deadline or remaining <= 0 or obj.deadline < date.today():
            return None
        months = max(1, math.ceil((obj.deadline - date.today()).days / 30.4375))
        return money(remaining / months)

    def get_status(self, obj):
        if obj.saved_amount >= obj.target_amount:
            return "Achieved"
        if obj.is_halted:
            return "Halted"
        if obj.deadline and obj.deadline < date.today():
            return "Overdue"
        return "Active"

    def get_contributions(self, obj):
        return GoalContributionSerializer(obj.contributions.all()[:10], many=True).data
