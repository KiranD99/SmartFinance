from datetime import date
from django.db import models
from django.utils import timezone
from django.contrib.auth.models import User

class Account(models.Model):
    TYPE_CHOICES = [
        ("Savings", "Savings"), ("Salary", "Salary"), ("Current", "Current"),
        ("Fixed Deposit", "Fixed Deposit"), ("Recurring Deposit", "Recurring Deposit"),
        ("Wallet", "Wallet / UPI"), ("Cash", "Cash"), ("Other", "Other"),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE)
    bank_name = models.CharField(max_length=100)
    account_type = models.CharField(max_length=20, choices=TYPE_CHOICES, default="Savings")
    last4 = models.CharField(max_length=4, blank=True, help_text="Last 4 digits only - never the full number")
    balance = models.DecimalField(max_digits=12, decimal_places=2)
    updated_at = models.DateTimeField(auto_now=True, null=True)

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
        ("Insurance", "Insurance"),
        ("Tax", "Tax"),
        ("Other", "Other"),

        # Income
        ("Salary", "Salary"),
        ("Freelance", "Freelance"),
        ("Business", "Business"),
        ("Investment", "Investment"),
        ("Gift", "Gift"),
    ]

    date = models.DateField(default=date.today)
    description = models.CharField(max_length=255)
    category = models.CharField(max_length=100, choices=CATEGORY_CHOICES)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    type = models.CharField(
        max_length=10,
        choices=TRANSACTION_TYPE_CHOICES
    )
    tags = models.CharField(max_length=100, blank=True, help_text="comma-separated")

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
        ("Electronics", "Electronics"),
        ("Shopping", "Shopping"),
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

    deadline = models.DateField(null=True, blank=True)  # optional target date
    notes = models.CharField(max_length=255, blank=True)

    # TEMPORARY null=True
    created_at = models.DateTimeField(
        auto_now_add=True,
        null=True,
        blank=True
    )

    def __str__(self):
        return self.name


class GoalContribution(models.Model):
    """Money added to (or, if negative, taken out of) a goal's savings."""
    goal = models.ForeignKey(Goal, on_delete=models.CASCADE, related_name="contributions")
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    date = models.DateField(default=date.today)
    note = models.CharField(max_length=100, blank=True)

    class Meta:
        ordering = ["-date", "-id"]


class Loan(models.Model):
    LOAN_TYPE_CHOICES = [
        ("Home", "Home"), ("Personal", "Personal"), ("Education", "Education"),
        ("Vehicle", "Vehicle"), ("Gold", "Gold"), ("Credit Card", "Credit Card"),
        ("Purchase EMI", "Purchase EMI"), ("Other", "Other"),
    ]
    INTEREST_TYPE_CHOICES = [
        ("reducing", "Reducing balance"),
        ("flat", "Flat"),
    ]

    name = models.CharField(max_length=100)
    lender = models.CharField(max_length=100, blank=True)
    loan_type = models.CharField(max_length=20, choices=LOAN_TYPE_CHOICES, default="Other")
    principal = models.DecimalField(max_digits=12, decimal_places=2)
    interest_rate = models.DecimalField(
        max_digits=5, decimal_places=2, default=0, help_text="Annual rate (%)"
    )
    interest_type = models.CharField(max_length=10, choices=INTEREST_TYPE_CHOICES, default="reducing")
    tenure_months = models.PositiveIntegerField(default=12)
    start_date = models.DateField()
    first_emi_date = models.DateField(
        null=True, blank=True,
        help_text="Due date of EMI 1. Blank = one month after the start date",
    )
    emi_override = models.DecimalField(
        max_digits=12, decimal_places=2, null=True, blank=True,
        help_text="Set if your bank's actual EMI differs from the calculated one",
    )
    closed_at = models.DateField(null=True, blank=True, help_text="Set when closed/settled early")
    # EMI-specific (credit card / purchase EMIs)
    item_name = models.CharField(max_length=100, blank=True, help_text="What was bought")
    no_cost_emi = models.BooleanField(default=False)
    processing_fee = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    def __str__(self):
        return self.name


class LoanPayment(models.Model):
    """One paid EMI. The n-th payment settles the n-th instalment."""
    loan = models.ForeignKey(Loan, on_delete=models.CASCADE, related_name="payments")
    due_date = models.DateField()
    paid_on = models.DateField(default=date.today)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    transaction = models.ForeignKey(
        "Transaction", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    class Meta:
        ordering = ["due_date"]


class Subscription(models.Model):
    CYCLE_CHOICES = [("monthly", "Monthly"), ("yearly", "Yearly")]

    name = models.CharField(max_length=100)  # platform
    plan_name = models.CharField(max_length=100, blank=True)
    category = models.CharField(max_length=50, blank=True)
    billing_cycle = models.CharField(max_length=10, choices=CYCLE_CHOICES, default="monthly")
    amount = models.DecimalField(max_digits=10, decimal_places=2)  # per billing cycle
    renewal_date = models.DateField()  # any past/next renewal date; later renewals are derived
    cancelled_at = models.DateField(null=True, blank=True)
    paused_at = models.DateField(null=True, blank=True)  # temporarily not renewing

    def __str__(self):
        return self.name


class SubscriptionPayment(models.Model):
    """One paid renewal. period_index counts renewals from the stored renewal_date (0 = that date)."""
    subscription = models.ForeignKey(Subscription, on_delete=models.CASCADE, related_name="payments")
    period_index = models.PositiveIntegerField()
    due_date = models.DateField()
    paid_on = models.DateField(default=date.today)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    transaction = models.ForeignKey(
        "Transaction", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    class Meta:
        # looked up by due date, so resuming with a new renewal date can't clash with old records
        unique_together = ("subscription", "due_date")
        ordering = ["due_date"]


class Investment(models.Model):
    TYPE_CHOICES = [
        ("Stocks", "Stocks"), ("Mutual Fund", "Mutual fund"), ("FD", "Fixed deposit"),
        ("RD", "Recurring deposit"), ("PPF/EPF/NPS", "PPF / EPF / NPS"), ("Gold", "Gold"),
        ("Crypto", "Crypto"), ("Other", "Other"),
    ]

    name_of_investment = models.CharField(max_length=100)
    investment_type = models.CharField(max_length=20, choices=TYPE_CHOICES, default="Other")
    amount = models.DecimalField(max_digits=12, decimal_places=2, help_text="Amount invested")
    date_of_investment = models.DateField()
    return_rate = models.DecimalField(
        max_digits=5, decimal_places=2, null=True, blank=True, help_text="Expected annual return (%)"
    )
    current_value = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    units = models.DecimalField(max_digits=14, decimal_places=4, null=True, blank=True)
    monthly_sip = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    maturity_date = models.DateField(null=True, blank=True)
    notes = models.CharField(max_length=255, blank=True)

    def __str__(self):
        return self.name_of_investment


class Rental(models.Model):
    CATEGORY_CHOICES = [
        ("Furniture", "Furniture"), ("Vehicle", "Vehicle (car / bike)"),
        ("Electronics", "Electronics"), ("Appliances", "Appliances"),
        ("Equipment", "Equipment / tools"), ("Property", "Property / space"),
        ("Clothing", "Clothing / costume"), ("Other", "Other"),
    ]
    RATE_UNIT_CHOICES = [
        ("hourly", "Per hour"), ("daily", "Per day"),
        ("monthly", "Per month"), ("yearly", "Per year"),
    ]

    name = models.CharField(max_length=100)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES, default="Other")
    provider = models.CharField(max_length=100, blank=True)  # who it is rented from
    rate_amount = models.DecimalField(max_digits=10, decimal_places=2)
    rate_unit = models.CharField(max_length=10, choices=RATE_UNIT_CHOICES)
    start_at = models.DateTimeField()
    end_at = models.DateTimeField(null=True, blank=True)  # blank = ongoing
    deposit = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    deposit_refunded = models.BooleanField(default=False)
    notes = models.CharField(max_length=255, blank=True)

    def __str__(self):
        return self.name


class RentalPayment(models.Model):
    """One paid rent period. period_index 0 is the first period starting at the rental's start."""
    rental = models.ForeignKey(Rental, on_delete=models.CASCADE, related_name="payments")
    period_index = models.PositiveIntegerField()
    due_date = models.DateField()
    paid_on = models.DateField(default=date.today)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    transaction = models.ForeignKey(
        "Transaction", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    class Meta:
        unique_together = ("rental", "period_index")
        ordering = ["period_index"]


class Asset(models.Model):
    CATEGORY_CHOICES = [
        ("Land", "Land"), ("Property", "House / property"), ("Vehicle", "Vehicle"),
        ("Furniture", "Furniture"), ("Electronics", "Electronics & appliances"),
        ("Jewellery", "Jewellery / gold"), ("Other", "Other"),
    ]
    SIZE_UNIT_CHOICES = [
        ("sqft", "sq ft"), ("sqm", "sq m"), ("cent", "cent"), ("acre", "acre"), ("guntha", "guntha"),
    ]

    # Categories whose worth changes over time and is tracked by hand. For everything else
    # (vehicle, furniture, electronics, other) the purchase price is used as the value.
    VALUE_TRACKED = ("Land", "Property", "Jewellery")
    INSURANCE_CATEGORIES = ("Vehicle",)
    WARRANTY_CATEGORIES = ("Vehicle", "Electronics")
    NAME_AND_PRICE_ONLY = ("Furniture",)  # just what it is and what was paid

    name = models.CharField(max_length=100)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES, default="Other")
    purchase_date = models.DateField(null=True, blank=True)
    purchase_price = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    current_value = models.DecimalField(max_digits=14, decimal_places=2)
    size_value = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    size_unit = models.CharField(max_length=10, choices=SIZE_UNIT_CHOICES, blank=True)
    location = models.CharField(max_length=150, blank=True)
    ownership_percent = models.DecimalField(max_digits=5, decimal_places=2, default=100)
    loan = models.ForeignKey("Loan", null=True, blank=True, on_delete=models.SET_NULL, related_name="assets")
    insurance_expiry = models.DateField(null=True, blank=True)
    warranty_expiry = models.DateField(null=True, blank=True)
    notes = models.CharField(max_length=255, blank=True)

    def __str__(self):
        return self.name


class AssetValue(models.Model):
    """History of an asset's estimated value."""
    asset = models.ForeignKey(Asset, on_delete=models.CASCADE, related_name="values")
    value = models.DecimalField(max_digits=14, decimal_places=2)
    date = models.DateField(default=date.today)

    class Meta:
        ordering = ["-date", "-id"]


class MonthlyIncome(models.Model):
    month = models.DateField(unique=True)  # store first day of the month
    amount = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f"{self.month.strftime('%B %Y')} - {self.amount}"

class ExpenseLimit(models.Model):
    """The spending allowance the user sets for a month. 0 means "no limit".
    A month with no row inherits the most recent earlier month's limit."""
    month = models.DateField(unique=True)  # first day of the month
    amount = models.DecimalField(max_digits=12, decimal_places=2)

    def __str__(self):
        return f"{self.month:%B %Y} limit - {self.amount}"


class MonthlyExpense(models.Model):
    month = models.DateField(unique=True)  # first day of the month
    amount = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f"{self.month} - {self.amount}"