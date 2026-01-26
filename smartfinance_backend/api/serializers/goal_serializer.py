from rest_framework import serializers
from datetime import date
from api.models import Goal

class GoalSerializer(serializers.ModelSerializer):
    progress_percent = serializers.SerializerMethodField()
    days_left = serializers.SerializerMethodField()
    status = serializers.SerializerMethodField()

    class Meta:
        model = Goal
        fields = [
            "id",
            "name",
            "target_amount",
            "saved_amount",
            "deadline",
            "category",
            "progress_percent",
            "days_left",
            "status",
            "is_halted",
        ]

    def get_progress_percent(self, obj):
        if obj.target_amount == 0:
            return 0
        return round((obj.saved_amount / obj.target_amount) * 100, 1)

    def get_days_left(self, obj):
        today = date.today()
        return (obj.deadline - today).days

    def get_status(self, obj):
        today = date.today()

        if obj.is_halted:
            return "Halted"
        elif obj.saved_amount >= obj.target_amount:
            return "Achieved"
        elif obj.deadline < today:
            return "Overdue"

        return "Active"