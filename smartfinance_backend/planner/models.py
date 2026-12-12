from datetime import date

from django.db import models


# ---------- Category budgets ----------
class CategoryBudget(models.Model):
    category = models.CharField(max_length=100, unique=True)  # an expense category of Transaction
    monthly_limit = models.DecimalField(max_digits=12, decimal_places=2)

    def __str__(self):
        return f"{self.category}: {self.monthly_limit}"


# ---------- Credit cards ----------
class CreditCard(models.Model):
    name = models.CharField(max_length=100)
    bank = models.CharField(max_length=100, blank=True)
    last4 = models.CharField(max_length=4, blank=True)
    credit_limit = models.DecimalField(max_digits=12, decimal_places=2)
    outstanding = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    statement_day = models.PositiveSmallIntegerField(null=True, blank=True)  # 1-28
    due_day = models.PositiveSmallIntegerField(null=True, blank=True)  # 1-28
    notes = models.CharField(max_length=255, blank=True)

    def __str__(self):
        return self.name


# ---------- Insurance ----------
class InsurancePolicy(models.Model):
    TYPE_CHOICES = [
        ("Life", "Life"), ("Term", "Term"), ("Health", "Health"), ("Vehicle", "Vehicle"),
        ("Home", "Home"), ("Travel", "Travel"), ("Other", "Other"),
    ]
    FREQUENCY_CHOICES = [
        ("monthly", "Monthly"), ("quarterly", "Quarterly"),
        ("half-yearly", "Half-yearly"), ("yearly", "Yearly"),
    ]
    STEP_MONTHS = {"monthly": 1, "quarterly": 3, "half-yearly": 6, "yearly": 12}

    name = models.CharField(max_length=100)
    policy_type = models.CharField(max_length=10, choices=TYPE_CHOICES, default="Health")
    insurer = models.CharField(max_length=100, blank=True)
    holder = models.CharField(max_length=100, blank=True, help_text="Who is covered")
    cover_amount = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    premium_amount = models.DecimalField(max_digits=12, decimal_places=2)
    frequency = models.CharField(max_length=12, choices=FREQUENCY_CHOICES, default="yearly")
    first_due_date = models.DateField(help_text="A premium due date; later ones follow the frequency")
    end_date = models.DateField(null=True, blank=True, help_text="Policy end / expiry")
    cancelled_at = models.DateField(null=True, blank=True)

    def __str__(self):
        return self.name


class InsurancePayment(models.Model):
    policy = models.ForeignKey(InsurancePolicy, on_delete=models.CASCADE, related_name="payments")
    due_date = models.DateField()
    paid_on = models.DateField(default=date.today)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    transaction = models.ForeignKey(
        "api.Transaction", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    class Meta:
        unique_together = ("policy", "due_date")
        ordering = ["-due_date"]


# ---------- Income sources ----------
class IncomeSource(models.Model):
    TYPE_CHOICES = [
        ("Salary", "Salary"), ("Freelance", "Freelance"), ("Business", "Business"),
        ("Rent", "Rent received"), ("Interest", "Interest / dividends"), ("Other", "Other"),
    ]
    FREQUENCY_CHOICES = [("monthly", "Monthly"), ("yearly", "Yearly")]

    name = models.CharField(max_length=100)
    source_type = models.CharField(max_length=10, choices=TYPE_CHOICES, default="Salary")
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    frequency = models.CharField(max_length=10, choices=FREQUENCY_CHOICES, default="monthly")
    pay_day = models.PositiveSmallIntegerField(null=True, blank=True, help_text="Day of month (1-28)")
    active = models.BooleanField(default=True)

    def __str__(self):
        return self.name


class IncomeReceipt(models.Model):
    source = models.ForeignKey(IncomeSource, on_delete=models.CASCADE, related_name="receipts")
    month = models.DateField(help_text="First day of the month it was received for")
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    received_on = models.DateField(default=date.today)
    transaction = models.ForeignKey(
        "api.Transaction", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    class Meta:
        unique_together = ("source", "month")
        ordering = ["-month"]


# ---------- Money lent / borrowed ----------
class PersonalDebt(models.Model):
    DIRECTION_CHOICES = [("lent", "I lent"), ("borrowed", "I borrowed")]

    person = models.CharField(max_length=100)
    direction = models.CharField(max_length=10, choices=DIRECTION_CHOICES)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    date = models.DateField(default=date.today)
    due_date = models.DateField(null=True, blank=True)
    note = models.CharField(max_length=255, blank=True)

    def __str__(self):
        return f"{self.direction} {self.amount} {self.person}"


class DebtPayment(models.Model):
    debt = models.ForeignKey(PersonalDebt, on_delete=models.CASCADE, related_name="payments")
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    date = models.DateField(default=date.today)

    class Meta:
        ordering = ["-date", "-id"]


# ---------- Tax ----------
class TaxEntry(models.Model):
    """A tax-saving investment/expense counted toward a deduction section."""
    SECTION_CHOICES = [
        ("80C", "80C (PPF, ELSS, EPF, life insurance...)"),
        ("80D", "80D (health insurance)"),
        ("80CCD1B", "80CCD(1B) (NPS extra)"),
        ("Other", "Other deduction"),
    ]
    financial_year = models.CharField(max_length=7)  # e.g. 2025-26
    section = models.CharField(max_length=10, choices=SECTION_CHOICES)
    description = models.CharField(max_length=150)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    date = models.DateField(default=date.today)

    class Meta:
        ordering = ["-date", "-id"]


class TaxPayment(models.Model):
    KIND_CHOICES = [
        ("TDS", "TDS (deducted)"), ("Advance", "Advance tax"),
        ("Self", "Self-assessment tax"), ("Other", "Other"),
    ]
    financial_year = models.CharField(max_length=7)
    kind = models.CharField(max_length=10, choices=KIND_CHOICES)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    date = models.DateField(default=date.today)
    note = models.CharField(max_length=150, blank=True)

    class Meta:
        ordering = ["-date", "-id"]


class TaxChecklistItem(models.Model):
    financial_year = models.CharField(max_length=7)
    label = models.CharField(max_length=150)
    done = models.BooleanField(default=False)

    class Meta:
        ordering = ["id"]


# ---------- Retirement ----------
class RetirementPlan(models.Model):
    current_age = models.PositiveSmallIntegerField(default=30)
    retirement_age = models.PositiveSmallIntegerField(default=60)
    life_expectancy = models.PositiveSmallIntegerField(default=85)
    monthly_expense_now = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    inflation_percent = models.DecimalField(max_digits=4, decimal_places=2, default=6)
    return_percent = models.DecimalField(max_digits=4, decimal_places=2, default=10)
    current_savings = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    monthly_saving = models.DecimalField(max_digits=12, decimal_places=2, default=0)


# ---------- People & shared expenses ----------
class Person(models.Model):
    name = models.CharField(max_length=100)
    relation = models.CharField(max_length=50, blank=True)
    is_dependent = models.BooleanField(default=False)
    monthly_support = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    notes = models.CharField(max_length=255, blank=True)

    def __str__(self):
        return self.name


class SharedExpense(models.Model):
    description = models.CharField(max_length=150)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    date = models.DateField(default=date.today)
    paid_by = models.ForeignKey(
        Person, null=True, blank=True, on_delete=models.SET_NULL, related_name="paid_expenses",
        help_text="Empty = you paid",
    )
    participants = models.ManyToManyField(Person, related_name="shared_in", blank=True)

    class Meta:
        ordering = ["-date", "-id"]


class Settlement(models.Model):
    """Money actually exchanged to settle up. Positive = they paid you, negative = you paid them."""
    person = models.ForeignKey(Person, on_delete=models.CASCADE, related_name="settlements")
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    date = models.DateField(default=date.today)
    note = models.CharField(max_length=150, blank=True)

    class Meta:
        ordering = ["-date", "-id"]


# ---------- Net worth history ----------
class NetWorthSnapshot(models.Model):
    date = models.DateField(unique=True)
    assets = models.DecimalField(max_digits=16, decimal_places=2)
    bank_balances = models.DecimalField(max_digits=16, decimal_places=2)
    investments = models.DecimalField(max_digits=16, decimal_places=2)
    receivables = models.DecimalField(max_digits=16, decimal_places=2, default=0)
    liabilities = models.DecimalField(max_digits=16, decimal_places=2)
    net_worth = models.DecimalField(max_digits=16, decimal_places=2)

    class Meta:
        ordering = ["date"]
