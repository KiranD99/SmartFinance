from datetime import date
from decimal import Decimal

from django.db.models import Sum

from api.loan_calc import loan_metrics, money
from api.models import Account, Asset, Investment, Loan


def net_worth():
    """What you own (assets by your share, bank balances, investments, money others owe you)
    minus what you owe (loans/EMIs, credit-card dues, money you borrowed)."""
    from planner.models import CreditCard, PersonalDebt

    assets = sum(
        (a.current_value * a.ownership_percent / 100 for a in Asset.objects.all()), Decimal("0")
    )
    bank = Account.objects.aggregate(t=Sum("balance"))["t"] or Decimal("0")
    # current value if you've entered one, otherwise what you put in
    invested = sum(
        (i.current_value if i.current_value is not None else i.amount for i in Investment.objects.all()),
        Decimal("0"),
    )
    loans = sum(
        (
            loan_metrics(l, l.payments.count())["outstanding"]
            for l in Loan.objects.filter(closed_at__isnull=True)
        ),
        Decimal("0"),
    )
    cards = CreditCard.objects.aggregate(t=Sum("outstanding"))["t"] or Decimal("0")
    lent = borrowed = Decimal("0")
    for d in PersonalDebt.objects.prefetch_related("payments"):
        left = max(d.amount - sum((p.amount for p in d.payments.all()), Decimal("0")), Decimal("0"))
        if d.direction == "lent":
            lent += left
        else:
            borrowed += left
    liabilities = loans + cards + borrowed
    return {
        "assets": money(assets),
        "bank_balances": money(bank),
        "investments": money(invested),
        "receivables": money(lent),
        "loans_outstanding": money(loans),
        "credit_card_dues": money(cards),
        "borrowed": money(borrowed),
        "liabilities": money(liabilities),
        "net_worth": money(assets + bank + invested + lent - liabilities),
    }


def record_snapshot():
    """Store (or refresh) today's net worth so a history can be charted."""
    from planner.models import NetWorthSnapshot

    n = net_worth()
    NetWorthSnapshot.objects.update_or_create(
        date=date.today(),
        defaults={
            "assets": n["assets"], "bank_balances": n["bank_balances"],
            "investments": n["investments"], "receivables": n["receivables"],
            "liabilities": n["liabilities"], "net_worth": n["net_worth"],
        },
    )
    return n
