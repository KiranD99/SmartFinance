from django.contrib import admin
from .models import Transaction
from .models import Account
from .models import Goal
from .models import Loan
from .models import Subscription
from .models import Investment
from .models import MonthlyIncome
from .models import MonthlyExpense


admin.site.register(Transaction)
class TransactionAdmin(admin.ModelAdmin):
    list_display = ("date", "description", "category", "amount", "type")
    list_filter = ("type", "category")

admin.site.register(Account)
admin.site.register(Goal)
admin.site.register(Loan)
admin.site.register(Subscription)
admin.site.register(Investment)
admin.site.register(MonthlyIncome)
admin.site.register(MonthlyExpense)