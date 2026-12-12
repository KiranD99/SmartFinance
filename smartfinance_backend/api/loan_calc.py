"""Loan maths. All money is rounded to 2 decimals (paise)."""
import calendar
from datetime import date
from decimal import Decimal, ROUND_HALF_UP

TWO = Decimal("0.01")


def money(x):
    return Decimal(x).quantize(TWO, rounding=ROUND_HALF_UP)


def add_months(d, months):
    """Same day-of-month `months` later, clamped to the month's last day."""
    total = d.month - 1 + months
    year, month = d.year + total // 12, total % 12 + 1
    return date(year, month, min(d.day, calendar.monthrange(year, month)[1]))


def emi_due_date(loan, k):
    """Due date of the k-th EMI (k starts at 1)."""
    if loan.first_emi_date:
        return add_months(loan.first_emi_date, k - 1)
    return add_months(loan.start_date, k)


def calculated_emi(principal, annual_rate, tenure, interest_type):
    principal, annual_rate = Decimal(principal), Decimal(annual_rate)
    if tenure <= 0:
        return money(principal)
    if interest_type == "flat":
        interest = principal * annual_rate / 100 * Decimal(tenure) / 12
        return money((principal + interest) / tenure)
    r = annual_rate / 1200
    if r == 0:
        return money(principal / tenure)
    growth = (1 + r) ** tenure
    return money(principal * r * growth / (growth - 1))


def outstanding_principal(principal, annual_rate, tenure, interest_type, emi, paid):
    principal = Decimal(principal)
    if paid >= tenure:
        return Decimal("0.00")
    if paid <= 0:
        return money(principal)
    if interest_type == "flat":
        return money(principal * Decimal(tenure - paid) / tenure)
    r = Decimal(annual_rate) / 1200
    if r == 0:
        return money(max(principal - Decimal(emi) * paid, 0))
    growth = (1 + r) ** paid
    balance = principal * growth - Decimal(emi) * (growth - 1) / r
    return money(max(balance, 0))


def loan_metrics(loan, paid, today=None):
    today = today or date.today()
    emi = loan.emi_override or calculated_emi(
        loan.principal, loan.interest_rate, loan.tenure_months, loan.interest_type
    )
    total_payable = money(emi * loan.tenure_months)
    closed = paid >= loan.tenure_months or loan.closed_at is not None
    next_due = None if closed else emi_due_date(loan, paid + 1)
    days_to_due = (next_due - today).days if next_due else None
    if closed:
        status = "Closed"
    elif days_to_due < 0:
        status = "Overdue"
    elif days_to_due <= 7:
        status = "Due soon"
    else:
        status = "Active"
    return {
        "emi": emi,
        "total_payable": total_payable,
        "total_interest": money(total_payable - Decimal(loan.principal)),
        "emis_paid": paid,
        "emis_remaining": 0 if closed else max(loan.tenure_months - paid, 0),
        "progress_percent": round(min(paid / loan.tenure_months * 100, 100), 1) if loan.tenure_months else 0,
        "outstanding": Decimal("0.00") if closed else outstanding_principal(
            loan.principal, loan.interest_rate, loan.tenure_months, loan.interest_type, emi, paid
        ),
        "next_due_date": next_due,
        "days_to_due": days_to_due,
        "status": status,
        "end_date": emi_due_date(loan, loan.tenure_months),
    }
