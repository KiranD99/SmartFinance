from django.db import models

class Account(models.Model):
    bank_name = models.CharField(max_length=100)
    balance = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return self.bank_name


class Transaction(models.Model):
    date = models.DateField()
    description = models.CharField(max_length=255)
    category = models.CharField(max_length=100)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    type = models.CharField(max_length=20)  # Income / Expense

    def __str__(self):
        return f"{self.description} - {self.amount}"


class Goal(models.Model):
    name = models.CharField(max_length=100)
    target_amount = models.DecimalField(max_digits=10, decimal_places=2)
    saved_amount = models.DecimalField(max_digits=10, decimal_places=2)
    deadline = models.DateField()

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