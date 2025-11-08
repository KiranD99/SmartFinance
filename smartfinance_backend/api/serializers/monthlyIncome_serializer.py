from rest_framework import serializers
from ..models import MonthlyIncome

class MonthlyIncomeSerializer(serializers.ModelSerializer):
    class Meta:
        model = MonthlyIncome
        fields = "__all__"
