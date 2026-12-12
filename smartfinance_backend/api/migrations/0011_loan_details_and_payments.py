import datetime
import re
from decimal import Decimal

import django.db.models.deletion
from django.db import migrations, models


def interest_text_to_rate(apps, schema_editor):
    Loan = apps.get_model("api", "Loan")
    for loan in Loan.objects.all():
        match = re.search(r"\d+(\.\d+)?", loan.interest or "")
        if match:
            loan.interest_rate = min(Decimal(match.group()), Decimal("999.99"))
            loan.save(update_fields=["interest_rate"])


class Migration(migrations.Migration):

    dependencies = [
        ("api", "0010_transaction_date_editable"),
    ]

    operations = [
        migrations.RenameField("loan", "amount", "principal"),
        migrations.RenameField("loan", "due_date", "start_date"),
        migrations.AlterField("loan", "principal", models.DecimalField(max_digits=12, decimal_places=2)),
        migrations.AddField("loan", "lender", models.CharField(max_length=100, blank=True, default=""), preserve_default=False),
        migrations.AddField("loan", "loan_type", models.CharField(
            max_length=20, default="Other",
            choices=[("Home", "Home"), ("Personal", "Personal"), ("Education", "Education"),
                     ("Vehicle", "Vehicle"), ("Gold", "Gold"), ("Credit Card", "Credit Card"), ("Other", "Other")])),
        migrations.AddField("loan", "interest_rate", models.DecimalField(
            max_digits=5, decimal_places=2, default=0, help_text="Annual rate (%)")),
        migrations.AddField("loan", "interest_type", models.CharField(
            max_length=10, default="reducing",
            choices=[("reducing", "Reducing balance"), ("flat", "Flat")])),
        migrations.AddField("loan", "tenure_months", models.PositiveIntegerField(default=12)),
        migrations.AddField("loan", "emi_override", models.DecimalField(
            max_digits=12, decimal_places=2, null=True, blank=True,
            help_text="Set if your bank's actual EMI differs from the calculated one")),
        migrations.RunPython(interest_text_to_rate, migrations.RunPython.noop),
        migrations.RemoveField("loan", "interest"),
        migrations.CreateModel(
            name="LoanPayment",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("due_date", models.DateField()),
                ("paid_on", models.DateField(default=datetime.date.today)),
                ("amount", models.DecimalField(max_digits=12, decimal_places=2)),
                ("loan", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="payments", to="api.loan")),
                ("transaction", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="+", to="api.transaction")),
            ],
            options={"ordering": ["due_date"]},
        ),
    ]
