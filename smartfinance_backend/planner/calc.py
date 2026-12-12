"""Pure calculations for the planner features (no HTTP)."""
import calendar
from datetime import date
from decimal import Decimal

from django.db.models import Sum

from api.loan_calc import add_months, money
from api.models import Transaction

from .models import InsurancePolicy, Person


# ---------------- credit cards ----------------
def next_day_of_month(day, today=None):
    """Next occurrence (today or later) of a day-of-month, clamped to the month length."""
    today = today or date.today()
    if not day:
        return None
    for offset in (0, 1):
        first = add_months(date(today.year, today.month, 1), offset)
        d = date(first.year, first.month, min(day, calendar.monthrange(first.year, first.month)[1]))
        if d >= today:
            return d
    return None


# ---------------- insurance ----------------
def policy_due_in_month(policy, year, month):
    """Premium due date falling in the month, or None (respects the policy end date)."""
    step = InsurancePolicy.STEP_MONTHS[policy.frequency]
    for k in range(0, 2000):
        due = add_months(policy.first_due_date, step * k)
        if (due.year, due.month) > (year, month):
            return None
        if (due.year, due.month) == (year, month):
            if policy.end_date and due >= policy.end_date:
                return None
            return due
    return None


# ---------------- budgets ----------------
def budget_status(year, month):
    from .models import CategoryBudget

    spent = {
        r["category"]: r["t"]
        for r in Transaction.objects.filter(type__iexact="expense", date__year=year, date__month=month)
        .values("category").annotate(t=Sum("amount"))
    }
    rows, total_limit, total_spent = [], Decimal("0"), Decimal("0")
    for b in CategoryBudget.objects.order_by("category"):
        used = spent.get(b.category, Decimal("0"))
        pct = float(used / b.monthly_limit * 100) if b.monthly_limit else 0
        rows.append({
            "id": b.id, "category": b.category, "limit": money(b.monthly_limit),
            "spent": money(used), "remaining": money(b.monthly_limit - used),
            "percent": round(pct, 1),
            "state": "over" if pct > 100 else "near" if pct >= 80 else "ok",
        })
        total_limit += b.monthly_limit
        total_spent += used
    budgeted = {b["category"] for b in rows}
    unbudgeted = sum((v for k, v in spent.items() if k not in budgeted), Decimal("0"))
    return {
        "month": f"{year:04d}-{month:02d}", "budgets": rows,
        "total_limit": money(total_limit), "total_spent": money(total_spent),
        "total_remaining": money(total_limit - total_spent),
        "unbudgeted_spent": money(unbudgeted),
    }


# ---------------- shared expenses ----------------
def person_balance(person):
    """Positive = this person owes you; negative = you owe them. Equal split, you always included."""
    from .models import SharedExpense

    balance = Decimal("0")
    for e in SharedExpense.objects.prefetch_related("participants"):
        people = {p.id for p in e.participants.all()}
        if e.paid_by_id:
            people.add(e.paid_by_id)
        share = e.amount / (len(people) + 1)  # +1 = you
        if e.paid_by_id is None and person.id in people:
            balance += share
        elif e.paid_by_id == person.id:
            balance -= share
    balance -= sum((s.amount for s in person.settlements.all()), Decimal("0"))
    return money(balance)


def share_each(expense):
    people = {p.id for p in expense.participants.all()}
    if expense.paid_by_id:
        people.add(expense.paid_by_id)
    return money(expense.amount / (len(people) + 1))


# ---------------- retirement ----------------
def retirement_projection(plan):
    infl = float(plan.inflation_percent) / 100
    ret = float(plan.return_percent) / 100
    years = max(plan.retirement_age - plan.current_age, 0)
    retired_years = max(plan.life_expectancy - plan.retirement_age, 1)

    expense_then_annual = float(plan.monthly_expense_now) * 12 * (1 + infl) ** years
    real = (1 + ret) / (1 + infl) - 1
    if abs(real) < 1e-9:
        needed = expense_then_annual * retired_years
    else:  # present value at retirement of inflation-linked yearly withdrawals (paid at start of year)
        needed = expense_then_annual * (1 - (1 + real) ** -retired_years) / real * (1 + real)

    i = (1 + ret) ** (1 / 12) - 1  # monthly return
    sip = float(plan.monthly_saving)
    savings = float(plan.current_savings)

    def corpus_after(months):
        if months <= 0:
            return savings
        if i == 0:
            return savings + sip * months
        g = (1 + i) ** months
        return savings * g + sip * (g - 1) / i

    projected = corpus_after(years * 12)
    gap = max(needed - projected, 0)
    extra = 0.0
    if gap > 0 and years > 0:
        g = (1 + i) ** (years * 12)
        extra = gap * i / (g - 1) if i else gap / (years * 12)
    series = [
        {"age": plan.current_age + y, "corpus": round(corpus_after(y * 12)), "needed": round(needed)}
        for y in range(0, years + 1)
    ]
    return {
        "years_to_retire": years,
        "retired_years": retired_years,
        "monthly_expense_at_retirement": round(expense_then_annual / 12),
        "corpus_needed": round(needed),
        "projected_corpus": round(projected),
        "shortfall": round(gap),
        "on_track": gap <= 0,
        "extra_monthly_saving_needed": round(extra),
        "total_monthly_saving_needed": round(sip + extra),
        "series": series,
    }
