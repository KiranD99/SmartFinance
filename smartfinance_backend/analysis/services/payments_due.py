"""Fixed monthly payments (loan/EMI instalments, recurring rent, insurance premiums and subscriptions) for a calendar month.

remaining = total - paid, so paying an instalment (even one for next month, in advance)
reduces the month it belongs to.
"""
from datetime import date

from api.loan_calc import add_months, emi_due_date, loan_metrics, money
from api.models import Loan, LoanPayment, Rental, RentalPayment, Subscription, SubscriptionPayment
from api.subscription_calc import renewal_for_month
from api.rental_calc import rent_period_for_month


def _month_start(d):
    return date(d.year, d.month, 1)


def _in_month(d, year, month):
    return d.year == year and d.month == month


def _loan_items(year, month, today):
    items, overdue_count, overdue_amount = [], 0, 0
    for loan in Loan.objects.filter(closed_at__isnull=True).order_by("id"):
        paid_count = loan.payments.count()
        emi = loan_metrics(loan, paid_count)["emi"]
        for k in range(1, loan.tenure_months + 1):
            due = emi_due_date(loan, k)
            if _in_month(due, year, month):
                paid = k <= paid_count
                items.append({
                    "kind": "loan",
                    "id": loan.id,
                    "name": loan.name,
                    "label": f"{'EMI' if loan.loan_type in ('Credit Card', 'Purchase EMI') else 'Loan EMI'} {k}/{loan.tenure_months}",
                    "amount": emi,
                    "due_date": due,
                    "paid": paid,
                    "can_pay": k == paid_count + 1,
                    "can_undo": paid and k == paid_count,
                    "hint": None if (paid or k == paid_count + 1) else "Pay the earlier EMIs first",
                })
                break
        # unpaid instalments that fell due before the current month (informational)
        if _month_start(today) == date(year, month, 1):
            for k in range(paid_count + 1, loan.tenure_months + 1):
                if emi_due_date(loan, k) < _month_start(today):
                    overdue_count += 1
                    overdue_amount += emi
                else:
                    break
    return items, overdue_count, overdue_amount


def _rental_items(year, month):
    items = []
    for rental in Rental.objects.all().order_by("id"):
        period = rent_period_for_month(rental, year, month)
        if not period:
            continue  # not recurring (hourly/daily), or nothing due that month
        k, due = period
        paid = rental.payments.filter(period_index=k).exists()
        items.append({
            "kind": "rental",
            "id": rental.id,
            "name": rental.name,
            "label": "Rent" if rental.rate_unit == "monthly" else "Yearly rent",
            "amount": money(rental.rate_amount),
            "due_date": due,
            "paid": paid,
            "can_pay": not paid,
            "can_undo": paid,
            "hint": None,
        })
    return items


def _subscription_items(year, month):
    items = []
    for sub in Subscription.objects.filter(cancelled_at__isnull=True, paused_at__isnull=True).order_by("id"):
        period = renewal_for_month(sub, year, month)
        if not period:
            continue
        _, due = period
        paid = sub.payments.filter(due_date=due).exists()
        items.append({
            "kind": "subscription", "id": sub.id, "name": sub.name,
            "label": f"{sub.billing_cycle.capitalize()} subscription", "amount": money(sub.amount),
            "due_date": due, "paid": paid, "can_pay": not paid, "can_undo": paid, "hint": None,
        })
    return items


def _insurance_items(year, month, today):
    from planner.calc import policy_due_in_month
    from planner.models import InsurancePolicy

    items = []
    for p in InsurancePolicy.objects.filter(cancelled_at__isnull=True).order_by("id"):
        if p.end_date and p.end_date < today:
            continue
        due = policy_due_in_month(p, year, month)
        if not due:
            continue
        paid = p.payments.filter(due_date=due).exists()
        items.append({
            "kind": "insurance", "id": p.id, "name": p.name,
            "label": f"{p.policy_type} insurance premium", "amount": money(p.premium_amount),
            "due_date": due, "paid": paid, "can_pay": not paid, "can_undo": paid, "hint": None,
        })
    return items


def payments_due_for_month(year, month, today=None):
    today = today or date.today()
    loan_items, overdue_count, overdue_amount = _loan_items(year, month, today)
    items = sorted(loan_items + _rental_items(year, month) + _insurance_items(year, month, today) + _subscription_items(year, month), key=lambda i: (i["paid"], i["due_date"]))
    total = sum(i["amount"] for i in items)
    paid = sum(i["amount"] for i in items if i["paid"])
    return {
        "month": f"{year:04d}-{month:02d}",
        "total": money(total),
        "paid": money(paid),
        "remaining": money(total - paid),
        "items": items,
        "overdue": {"count": overdue_count, "amount": money(overdue_amount)},
    }


def payments_due(today=None):
    today = today or date.today()
    nxt = add_months(_month_start(today), 1)
    return {
        "this_month": payments_due_for_month(today.year, today.month, today),
        "next_month": payments_due_for_month(nxt.year, nxt.month, today),
    }


KIND_LABEL = {
    "loan": "Loans & EMIs", "rental": "Rent", "subscription": "Subscriptions", "insurance": "Insurance",
}


def _payment_records(year, month):
    """(kind, record) for payments (EMIs, rent, subscriptions, premiums) whose due date is in the month."""
    from planner.models import InsurancePayment

    for kind, model in (("loan", LoanPayment), ("rental", RentalPayment),
                        ("subscription", SubscriptionPayment), ("insurance", InsurancePayment)):
        for r in model.objects.filter(due_date__year=year, due_date__month=month):
            yield kind, r


def all_payment_transaction_ids():
    """Ids of the expense transactions that the mark-paid buttons created."""
    from planner.models import InsurancePayment

    ids = set()
    for model in (LoanPayment, RentalPayment, SubscriptionPayment, InsurancePayment):
        ids.update(model.objects.exclude(transaction__isnull=True).values_list("transaction_id", flat=True))
    return ids


def fixed_payments_for_month(year, month, today=None):
    """What the month's fixed payments come to: those already paid (by their due month, so an
    EMI paid early still belongs to the month it is for) plus those still to pay."""
    today = today or date.today()
    by_kind = {}
    paid = 0
    for kind, r in _payment_records(year, month):
        paid += r.amount
        by_kind[kind] = by_kind.get(kind, 0) + r.amount
    unpaid = 0
    # a past month only counts what was actually paid; this month and later also count what is still due
    if (year, month) >= (today.year, today.month):
        data = payments_due_for_month(year, month, today)
        for i in data["items"]:
            if not i["paid"]:
                unpaid += i["amount"]
                by_kind[i["kind"]] = by_kind.get(i["kind"], 0) + i["amount"]
    return {
        "paid": money(paid), "unpaid": money(unpaid), "total": money(paid + unpaid),
        "by_kind": {KIND_LABEL[k]: money(v) for k, v in by_kind.items()},
    }
