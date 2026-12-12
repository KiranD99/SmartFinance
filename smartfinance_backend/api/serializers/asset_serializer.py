from datetime import date
from decimal import Decimal

from rest_framework import serializers

from ..loan_calc import loan_metrics, money
from ..models import Asset, AssetValue


def _expiry(d, today):
    """(days_left, state) where state is ok / soon (<=30 days) / expired, or (None, None)."""
    if not d:
        return None, None
    days = (d - today).days
    return days, "expired" if days < 0 else "soon" if days <= 30 else "ok"


class AssetSerializer(serializers.ModelSerializer):
    your_value = serializers.SerializerMethodField()
    gain = serializers.SerializerMethodField()
    gain_percent = serializers.SerializerMethodField()
    loan_name = serializers.SerializerMethodField()
    loan_outstanding = serializers.SerializerMethodField()
    insurance = serializers.SerializerMethodField()
    warranty = serializers.SerializerMethodField()
    history = serializers.SerializerMethodField()
    value_tracked = serializers.SerializerMethodField()

    class Meta:
        model = Asset
        extra_kwargs = {"current_value": {"required": False}}
        fields = [
            "id", "name", "category", "purchase_date", "purchase_price", "current_value",
            "size_value", "size_unit", "location", "ownership_percent", "loan",
            "insurance_expiry", "warranty_expiry", "notes",
            "your_value", "gain", "gain_percent", "loan_name", "loan_outstanding",
            "insurance", "warranty", "history", "value_tracked",
        ]

    # ---- validation
    def validate_name(self, v):
        v = v.strip()
        if not v:
            raise serializers.ValidationError("Name is required.")
        return v

    def validate_current_value(self, v):
        if v < 0:
            raise serializers.ValidationError("Value can't be negative.")
        return v

    def validate_purchase_price(self, v):
        if v is not None and v < 0:
            raise serializers.ValidationError("Price can't be negative.")
        return v

    def validate_size_value(self, v):
        if v is not None and v <= 0:
            raise serializers.ValidationError("Size must be greater than 0.")
        return v

    def validate_ownership_percent(self, v):
        if v <= 0 or v > 100:
            raise serializers.ValidationError("Enter a share between 1 and 100.")
        return v

    def validate(self, data):
        category = data.get("category", getattr(self.instance, "category", "Other"))
        if category in Asset.VALUE_TRACKED:
            value = data.get("current_value", getattr(self.instance, "current_value", None))
            if value is None:
                raise serializers.ValidationError({"current_value": "Enter its current worth."})
        else:
            # worth doesn't change over time: the purchase price is its value
            price = data.get("purchase_price", getattr(self.instance, "purchase_price", None))
            if price is None:
                raise serializers.ValidationError({"purchase_price": "Enter what you paid for it."})
            data["current_value"] = price
            data["ownership_percent"] = 100
            data["size_value"] = None
            data["size_unit"] = ""
        # drop details that don't apply to this kind of asset
        if category not in Asset.INSURANCE_CATEGORIES:
            data["insurance_expiry"] = None
        if category not in Asset.WARRANTY_CATEGORIES:
            data["warranty_expiry"] = None
        if category in Asset.NAME_AND_PRICE_ONLY:
            data["purchase_date"] = None
            data["loan"] = None
            data["notes"] = ""
            data["location"] = ""
        size = data.get("size_value", getattr(self.instance, "size_value", None))
        unit = data.get("size_unit", getattr(self.instance, "size_unit", ""))
        if size and not unit:
            raise serializers.ValidationError({"size_unit": "Choose a unit for the size."})
        return data

    # ---- keep a value history
    def create(self, validated_data):
        asset = super().create(validated_data)
        if asset.category in Asset.VALUE_TRACKED:
            AssetValue.objects.create(asset=asset, value=asset.current_value)
        return asset

    def update(self, instance, validated_data):
        old = instance.current_value
        asset = super().update(instance, validated_data)
        if asset.category in Asset.VALUE_TRACKED and asset.current_value != old:
            AssetValue.objects.create(asset=asset, value=asset.current_value)
        return asset

    # ---- computed
    def get_your_value(self, o):
        return money(o.current_value * o.ownership_percent / 100)

    def get_gain(self, o):
        if o.category not in Asset.VALUE_TRACKED or not o.purchase_price:
            return None
        return money(o.current_value - o.purchase_price)

    def get_gain_percent(self, o):
        if o.category not in Asset.VALUE_TRACKED or not o.purchase_price:
            return None
        return round(float((o.current_value - o.purchase_price) / o.purchase_price * 100), 1)

    def get_loan_name(self, o):
        return o.loan.name if o.loan else None

    def get_loan_outstanding(self, o):
        if not o.loan:
            return None
        return loan_metrics(o.loan, o.loan.payments.count())["outstanding"]

    def get_insurance(self, o):
        days, state = _expiry(o.insurance_expiry, date.today())
        return {"days": days, "state": state}

    def get_warranty(self, o):
        days, state = _expiry(o.warranty_expiry, date.today())
        return {"days": days, "state": state}

    def get_history(self, o):
        return [{"id": v.id, "value": v.value, "date": v.date} for v in o.values.all()[:10]]

    def get_value_tracked(self, o):
        return o.category in Asset.VALUE_TRACKED
