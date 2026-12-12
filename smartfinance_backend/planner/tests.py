"""Behaviour tests for the planner features, transactions filters and investments.

Run with:  python manage.py test planner
Money values are compared as 2-decimal strings (the helper normalises floats).
"""
from datetime import date, timedelta

from django.test import TestCase
from django.test import client as dc
from rest_framework.test import APIClient


def _norm(o, k=""):
    if isinstance(o, dict):
        return {a: _norm(b, a) for a, b in o.items()}
    if isinstance(o, list):
        return [_norm(x, k) for x in o]
    if isinstance(o, float) and not k.endswith("percent"):
        return "%.2f" % o
    return o


class PlannerApiTests(TestCase):
    def setUp(self):
        self._orig = dc.Client._parse_json
        orig = self._orig
        dc.Client._parse_json = lambda s, r, **kw: _norm(orig(s, r, **kw))

    def tearDown(self):
        dc.Client._parse_json = self._orig

    def test_everything(self):
        from django.contrib.auth import get_user_model

        c = APIClient()
        c.force_authenticate(get_user_model().objects.create_user("tester", password="Str0ng-pass-1"))
        t = date.today()

        def ok(label, cond):
            self.assertTrue(cond, label)

        def post(u, d):
            return c.post("/api/" + u, d, format="json")

        # transactions filters + tags
        post("transactions/",{"description":"Pizza","category":"Food","amount":"300","type":"expense","date":str(date.today()),"tags":"Fun, Weekend, fun"})
        post("transactions/",{"description":"Bus","category":"Transportation","amount":"50","type":"expense","date":str(date.today())})
        r=c.get("/api/transactions/?q=piz").json(); ok("search",len(r)==1 and r[0]["tags"]=="fun, weekend")
        ok("tag filter",len(c.get("/api/transactions/?tag=weekend").json())==1)
        ok("bad date ignored",c.get("/api/transactions/?date_from=zzz").status_code==200)
        ok("neg amount rejected",post("transactions/",{"description":"x","category":"Food","amount":"-5","type":"expense","date":str(date.today())}).status_code==400)
        # budgets
        ok("budget non-expense cat rejected",post("planner/budgets/",{"category":"Salary","monthly_limit":"100"}).status_code==400)
        ok("budget create",post("planner/budgets/",{"category":"Food","monthly_limit":"1000"}).status_code==201)
        ok("dup budget rejected",post("planner/budgets/",{"category":"Food","monthly_limit":"500"}).status_code==400)
        b=c.get("/api/planner/budgets/status/").json()

        # credit cards
        r=post("planner/credit-cards/",{"name":"HDFC","credit_limit":"100000","outstanding":"40000","due_day":5,"statement_day":20}).json()
        ok("card util", r["utilization_percent"]==40.0 and r["available"]=="60000.00" and r["utilization_state"]=="watch")
        ok("card bad day", post("planner/credit-cards/",{"name":"x","credit_limit":"10","due_day":31}).status_code==400)
        ok("card bad last4", post("planner/credit-cards/",{"name":"x","credit_limit":"10","last4":"12a"}).status_code==400)
        cid=r["id"]
        ok("card overpay rejected",post(f"planner/credit-cards/{cid}/record-payment/",{"amount":"50000"}).status_code==400)
        ok("card pay",post(f"planner/credit-cards/{cid}/record-payment/",{"amount":"10000"}).json()["outstanding"]=="30000.00")
        # insurance
        r=post("planner/insurance/",{"name":"Health","policy_type":"Health","premium_amount":"12000","frequency":"yearly","first_due_date":str(date(t.year-1,t.month,5)),"end_date":str(date(t.year+3,1,1))})
        j=r.json(); ok("insurance create",r.status_code==201 and j["yearly_premium"]=="12000.00" and len(j["payment_schedule"])==1)
        pid=j["id"]
        ok("ins mark paid",post(f"planner/insurance/{pid}/mark-paid/",{}).status_code==201)
        ok("ins dup rejected",post(f"planner/insurance/{pid}/mark-paid/",{}).status_code==400)
        ok("ins tx created",any(x["category"]=="Insurance" for x in c.get("/api/transactions/").json()))
        post(f"planner/insurance/{pid}/undo-payment/",{}); ok("ins undo",not any(x["category"]=="Insurance" for x in c.get("/api/transactions/").json()))
        ok("ins no due other month",post(f"planner/insurance/{pid}/mark-paid/",{"month":"2000-01"}).status_code==400)
        ok("ins bad month",post(f"planner/insurance/{pid}/mark-paid/",{"month":"abc"}).status_code==400)
        post(f"planner/insurance/{pid}/cancel/",{}); ok("ins cancelled",c.get(f"/api/planner/insurance/{pid}/").json()["status"]=="Cancelled")
        # income
        r=post("planner/income-sources/",{"name":"Job","source_type":"Salary","amount":"50000","frequency":"monthly","pay_day":1}).json(); sid=r["id"]
        ok("income receive",post(f"planner/income-sources/{sid}/receive/",{}).status_code==201)
        ok("income dup",post(f"planner/income-sources/{sid}/receive/",{}).status_code==400)
        ok("income tx",any(x["type"]=="income" and x["amount"]=="50000.00" for x in c.get("/api/transactions/").json()))
        ok("income summary",c.get("/api/planner/income-sources/summary/").json()["received_this_month"]=="50000.00")
        post(f"planner/income-sources/{sid}/undo-receipt/",{}); ok("income undo",c.get("/api/planner/income-sources/summary/").json()["received_this_month"]=="0.00")
        # debts
        r=post("planner/debts/",{"person":"Ravi","direction":"lent","amount":"5000","due_date":str(t-timedelta(days=1))}).json(); did=r["id"]
        ok("debt overdue",r["status"]=="Overdue")
        ok("debt overpay",post(f"planner/debts/{did}/add-payment/",{"amount":"6000"}).status_code==400)
        ok("debt partial",post(f"planner/debts/{did}/add-payment/",{"amount":"2000"}).json()["remaining"]=="3000.00")
        ok("debt settle",post(f"planner/debts/{did}/settle/",{}).json()["status"]=="Settled")
        ok("debt settle twice",post(f"planner/debts/{did}/settle/",{}).status_code==400)
        post("planner/debts/",{"person":"Bank pal","direction":"borrowed","amount":"1000"}); post("planner/debts/",{"person":"Sam","direction":"lent","amount":"700"})
        ok("debt summary",c.get("/api/planner/debts/summary/").json()=={"to_receive":"700.00","to_pay":"1000.00"})
        # tax
        ok("tax bad fy",post("planner/tax-entries/",{"financial_year":"25","section":"80C","description":"x","amount":"1"}).status_code==400)
        post("planner/tax-entries/",{"financial_year":"2025-26","section":"80C","description":"PPF","amount":"100000"})
        post("planner/tax-entries/",{"financial_year":"2025-26","section":"80C","description":"ELSS","amount":"70000"})
        s=c.get("/api/planner/tax-summary/?fy=2025-26").json(); s80=[x for x in s["sections"] if x["section"]=="80C"][0]
        ok("tax 80C over",s80["used"]=="170000.00" and s80["over_limit"] and s80["remaining"]=="0.00")
        post("planner/tax-payments/",{"financial_year":"2025-26","kind":"TDS","amount":"9000"})
        ok("tax paid",c.get("/api/planner/tax-summary/?fy=2025-26").json()["tax_paid_total"]=="9000.00")
        l=post("planner/tax-checklist/seed/",{"financial_year":"2025-26"}).json(); ok("checklist seed",len(l)==7)
        ok("checklist seed idempotent",len(post("planner/tax-checklist/seed/",{"financial_year":"2025-26"}).json())==7)
        ok("checklist toggle",c.patch(f"/api/planner/tax-checklist/{l[0]['id']}/",{"done":True},format="json").json()["done"])
        # retirement
        r=c.get("/api/planner/retirement/").json(); ok("retirement default",r["result"]["years_to_retire"]==30)
        r=c.put("/api/planner/retirement/",{"current_age":30,"retirement_age":60,"life_expectancy":85,"monthly_expense_now":50000,"inflation_percent":6,"return_percent":10,"current_savings":500000,"monthly_saving":10000},format="json").json()["result"]


        ok("retirement bad age",c.put("/api/planner/retirement/",{"retirement_age":20},format="json").status_code==400)
        r0=c.put("/api/planner/retirement/",{"retirement_age":60,"inflation_percent":10,"return_percent":10},format="json").json()["result"]; ok("retirement real=0 ok",r0["corpus_needed"]>0)
        # people & shared
        a=post("planner/people/",{"name":"Asha"}).json(); b2=post("planner/people/",{"name":"Bob"}).json()
        ok("shared needs participants",post("planner/shared-expenses/",{"description":"Dinner","amount":"900"}).status_code==400)
        post("planner/shared-expenses/",{"description":"Dinner","amount":"900","participants":[a["id"],b2["id"]]})   # I paid: each owes 300
        post("planner/shared-expenses/",{"description":"Cab","amount":"200","paid_by":a["id"],"participants":[a["id"]]})  # Asha paid: me share 100
        bal={p["name"]:p["balance"] for p in c.get("/api/planner/people/").json()}

        ok("balances", bal["Asha"]=="200.00" and bal["Bob"]=="300.00")  # Asha: +300 -100
        post("planner/settlements/",{"person":a["id"],"amount":"200"}); 
        ok("settled", {p["name"]:p["balance"] for p in c.get("/api/planner/people/").json()}["Asha"]=="0.00")
        # investments + net worth
        r=post("investments/",{"name_of_investment":"Nifty","investment_type":"Mutual Fund","amount":"10000","date_of_investment":str(t),"current_value":"12500"}).json()
        ok("inv gain",r["gain"]=="2500.00" and r["gain_percent"]==25.0 and r["value_now"]=="12500.00")
        ok("inv no value",post("investments/",{"name_of_investment":"FD","amount":"1000","date_of_investment":str(t)}).json()["gain"] is None)
        ok("inv bad amount",post("investments/",{"name_of_investment":"x","amount":"0","date_of_investment":str(t)}).status_code==400)
        n=c.get("/api/analysis/dashboard/net-worth/").json()
        ok("networth math", n["investments"]=="13500.00" and n["receivables"]=="700.00" and n["borrowed"]=="1000.00" and n["credit_card_dues"]=="30000.00")
        ok("history snapshot",len(c.get("/api/planner/net-worth-history/").json())==1)
