import csv
import io
from datetime import date
from decimal import Decimal

from django.db.models import Sum
from django.db.models.functions import ExtractMonth

from api.loan_calc import money
from api.models import Transaction

MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def yearly_report(year):
    """Month-by-month income/expense/savings for a calendar year plus spending by category."""
    base = Transaction.objects.filter(date__year=year)
    income = {r["m"]: r["t"] for r in base.filter(type__iexact="income")
              .annotate(m=ExtractMonth("date")).values("m").annotate(t=Sum("amount"))}
    expense = {r["m"]: r["t"] for r in base.filter(type__iexact="expense")
               .annotate(m=ExtractMonth("date")).values("m").annotate(t=Sum("amount"))}
    months, total_in, total_out = [], Decimal("0"), Decimal("0")
    for m in range(1, 13):
        i, e = income.get(m, Decimal("0")), expense.get(m, Decimal("0"))
        total_in += i
        total_out += e
        months.append({
            "month": MONTHS[m - 1], "income": money(i), "expense": money(e),
            "savings": money(i - e),
            "savings_rate": round(float((i - e) / i * 100), 1) if i else None,
        })
    cats = (base.filter(type__iexact="expense").values("category")
            .annotate(t=Sum("amount")).order_by("-t"))
    categories = [
        {"category": c["category"], "amount": money(c["t"]),
         "percent": round(float(c["t"] / total_out * 100), 1) if total_out else 0}
        for c in cats
    ]
    active = [m for m in months if m["income"] or m["expense"]]
    return {
        "year": year, "months": months, "categories": categories,
        "total_income": money(total_in), "total_expense": money(total_out),
        "total_savings": money(total_in - total_out),
        "savings_rate": round(float((total_in - total_out) / total_in * 100), 1) if total_in else None,
        "avg_monthly_expense": money(total_out / len(active)) if active else 0.0,
    }


def transactions_csv(date_from=None, date_to=None):
    qs = Transaction.objects.order_by("date", "id")
    if date_from:
        qs = qs.filter(date__gte=date_from)
    if date_to:
        qs = qs.filter(date__lte=date_to)
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["Date", "Description", "Category", "Type", "Amount", "Tags"])
    for t in qs:
        # guard against spreadsheet formula injection from imported descriptions
        desc = t.description
        if desc[:1] in ("=", "+", "-", "@"):
            desc = "'" + desc
        w.writerow([t.date, desc, t.category, t.type.lower(), t.amount, t.tags])
    return buf.getvalue()


def backup_data():
    """Everything in the database as plain JSON (no users/passwords)."""
    from django.apps import apps
    from django.core import serializers
    import json

    models = [m for app in ("api", "planner") for m in apps.get_app_config(app).get_models()]
    return {
        "exported_on": date.today().isoformat(),
        "tables": {
            m._meta.label: json.loads(serializers.serialize("json", m.objects.all()))
            for m in models
        },
    }
