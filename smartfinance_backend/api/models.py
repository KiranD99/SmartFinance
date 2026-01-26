from django.db import models
from django.utils import timezone
from django.contrib.auth.models import User

class Account(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    bank_name = models.CharField(max_length=100)
    balance = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return self.bank_name


class Transaction(models.Model):

    TRANSACTION_TYPE_CHOICES = [
        ("income", "Income"),
        ("expense", "Expense"),
    ]

    CATEGORY_CHOICES = [
        # Expense
        ("Food", "Food"),
        ("Transportation", "Transportation"),
        ("Bills & Utilities", "Bills & Utilities"),
        ("Shopping", "Shopping"),
        ("Entertainment", "Entertainment"),
        ("Health", "Health"),
        ("Education", "Education"),
        ("Rent", "Rent"),
        ("Travel", "Travel"),
        ("Subscriptions", "Subscriptions"),
        ("Other", "Other"),

        # Income
        ("Salary", "Salary"),
        ("Freelance", "Freelance"),
        ("Business", "Business"),
        ("Investment", "Investment"),
        ("Gift", "Gift"),
    ]

    date = models.DateField(auto_now_add=True)
    description = models.CharField(max_length=255)
    category = models.CharField(max_length=100, choices=CATEGORY_CHOICES)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    type = models.CharField(
        max_length=10,
        choices=TRANSACTION_TYPE_CHOICES
    )

    def __str__(self):
        return f"{self.description} - {self.amount}"


class Goal(models.Model):

    CATEGORY_CHOICES = [
        ("Emergency", "Emergency"),
        ("Transportation", "Transportation"),
        ("Travel", "Travel"),
        ("Home", "Home"),
        ("Education", "Education"),
        ("Investment", "Investment"),
        ("Other", "Other"),
    ]

    name = models.CharField(max_length=100)
    target_amount = models.DecimalField(max_digits=12, decimal_places=2)
    saved_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    is_halted = models.BooleanField(default=False)

    # TEMPORARY null=True
    category = models.CharField(
        max_length=50,
        choices=CATEGORY_CHOICES,
        null=True,
        blank=True
    )

    deadline = models.DateField()

    # TEMPORARY null=True
    created_at = models.DateTimeField(
        auto_now_add=True,
        null=True,
        blank=True
    )

    def __str__(self):
        return self.name


class Loan(models.Model):
    name = models.CharField(max_length=100)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    due_date = models.DateField()
    interest = models.CharField(max_length=20, blank=True)

    def __str__(self):
        return self.name


class Subscription(models.Model):
    name = models.CharField(max_length=100)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    renewal_date = models.DateField()

    def __str__(self):
        return self.name


class Investment(models.Model):
    name_of_investment = models.CharField(max_length=100)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    date_of_investment = models.DateField()
    return_rate = models.DecimalField(max_digits=5, decimal_places=2, help_text="Annual return rate (%)")

    def __str__(self):
        return self.name_of_investment

class MonthlyIncome(models.Model):
    month = models.DateField(unique=True)  # store first day of the month
    amount = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f"{self.month.strftime('%B %Y')} - {self.amount}"

class MonthlyExpense(models.Model):
    month = models.DateField(unique=True)  # first day of the month
    amount = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f"{self.month} - {self.amount}"