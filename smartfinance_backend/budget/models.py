from django.db import models
from django.contrib.auth.models import User


class MonthlyBudget(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    year = models.IntegerField()
    month = models.IntegerField()  # 1 = Jan, 12 = Dec
    amount = models.DecimalField(max_digits=10, decimal_places=2)

    class Meta:
        unique_together = ("user", "year", "month")

    def __str__(self):
        return f"{self.user} - {self.month}/{self.year} - ₹{self.amount}"
