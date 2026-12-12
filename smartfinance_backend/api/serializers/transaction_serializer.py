from rest_framework import serializers
from ..models import Transaction

class TransactionSerializer(serializers.ModelSerializer):

    class Meta:
        model = Transaction
        fields = [
            "id", "date", "description", "category", "amount", "type", "tags"]

    def validate_tags(self, v):
        parts = [t.strip().lower() for t in v.split(",") if t.strip()]
        return ", ".join(dict.fromkeys(parts))[:100]

    def validate_amount(self, v):
        if v <= 0:
            raise serializers.ValidationError("Amount must be greater than 0.")
        return v
