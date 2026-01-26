from django.db import models
from django.contrib.auth.models import User


class SavingsEntry(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    date = models.DateField()
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    source = models.CharField(
        max_length=100,
        choices=[
            ("Bank", "Bank"),
            ("Cash", "Cash"),
            ("FD", "Fixed Deposit"),
            ("RD", "Recurring Deposit"),
            ("Other", "Other"),
        ]
    )

    def __str__(self):
        return f"{self.user} - ₹{self.amount} ({self.source})"
