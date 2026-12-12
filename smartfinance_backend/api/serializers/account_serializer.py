from rest_framework import serializers

from ..models import Account


class AccountSerializer(serializers.ModelSerializer):
    class Meta:
        model = Account
        fields = ["id", "bank_name", "account_type", "last4", "balance", "updated_at", "user"]
        read_only_fields = ["user", "updated_at"]

    def validate_bank_name(self, v):
        v = v.strip()
        if not v:
            raise serializers.ValidationError("Bank name is required.")
        return v

    def validate_last4(self, v):
        v = v.strip()
        if v and not (v.isdigit() and len(v) == 4):
            raise serializers.ValidationError("Enter exactly the last 4 digits, or leave empty.")
        return v
