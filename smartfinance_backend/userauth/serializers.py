from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

User = get_user_model()


def _check_password(value, user=None):
    try:
        validate_password(value, user)
    except DjangoValidationError as e:
        raise serializers.ValidationError(list(e.messages))
    return value


class RegisterSerializer(serializers.Serializer):
    username = serializers.RegexField(
        r"^[A-Za-z0-9_.-]{3,30}$",
        error_messages={"invalid": "Use 3-30 letters, numbers, dots, dashes or underscores."},
    )
    email = serializers.EmailField()
    first_name = serializers.CharField(max_length=60, required=False, allow_blank=True)
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_username(self, v):
        if User.objects.filter(username__iexact=v).exists():
            raise serializers.ValidationError("That username is taken.")
        return v

    def validate_email(self, v):
        v = v.strip().lower()
        if User.objects.filter(email__iexact=v).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return v

    def validate(self, data):
        probe = User(username=data["username"], email=data["email"], first_name=data.get("first_name", ""))
        _check_password(data["password"], probe)
        return data

    def create(self, validated):
        return User.objects.create_user(
            username=validated["username"], email=validated["email"],
            password=validated["password"], first_name=validated.get("first_name", "").strip(),
        )


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name", "date_joined", "last_login"]
        read_only_fields = ["id", "username", "date_joined", "last_login"]

    def validate_email(self, v):
        v = v.strip().lower()
        if not v:
            raise serializers.ValidationError("Email is required.")
        if User.objects.filter(email__iexact=v).exclude(pk=self.instance.pk).exists():
            raise serializers.ValidationError("Another account already uses this email.")
        return v


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True, trim_whitespace=False)
    new_password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_old_password(self, v):
        if not self.context["request"].user.check_password(v):
            raise serializers.ValidationError("Your current password is incorrect.")
        return v

    def validate(self, data):
        if data["old_password"] == data["new_password"]:
            raise serializers.ValidationError({"new_password": "Choose a password different from the current one."})
        _check_password(data["new_password"], self.context["request"].user)
        return data
