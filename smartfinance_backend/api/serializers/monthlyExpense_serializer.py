from rest_framework import serializers
from ..models import MonthlyExpense

class MonthlyExpenseSerializer(serializers.ModelSerializer):
    class Meta:
        model = MonthlyExpense
        fields = '__all__'