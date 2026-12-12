from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

User = get_user_model()
GOOD = "Tr1cky-passw0rd!"


class AuthTests(TestCase):
    def setUp(self):
        cache.clear()  # the login/register throttles use the cache
        self.c = APIClient()

    def register(self, **over):
        body = {"username": "asha", "email": "Asha@Example.com", "first_name": "Asha", "password": GOOD}
        body.update(over)
        return self.c.post("/api/auth/register/", body, format="json")

    def test_api_requires_login(self):
        for url in ("/api/transactions/", "/api/accounts/", "/api/analysis/dashboard/summary/",
                    "/api/planner/budgets/", "/api/analysis/export/backup.json", "/api/auth/me/"):
            self.assertEqual(self.c.get(url).status_code, 401, url)

    def test_register_login_me(self):
        r = self.register()
        self.assertEqual(r.status_code, 201)
        self.assertIn("access", r.json())
        self.assertEqual(User.objects.get(username="asha").email, "asha@example.com")  # lower-cased
        # username or email both work, any case
        for ident in ("asha", "ASHA", "asha@example.com"):
            self.assertEqual(self.c.post("/api/auth/login/", {"username": ident, "password": GOOD}, format="json").status_code, 200, ident)
        tok = self.c.post("/api/auth/login/", {"username": "asha", "password": GOOD}, format="json").json()["access"]
        self.c.credentials(HTTP_AUTHORIZATION="Bearer " + tok)
        me = self.c.get("/api/auth/me/").json()
        self.assertEqual(me["username"], "asha")
        self.assertNotIn("password", me)
        self.assertEqual(self.c.get("/api/transactions/").status_code, 200)

    def test_register_validation(self):
        self.assertEqual(self.register(password="short").status_code, 400)
        self.assertEqual(self.register(password="password").status_code, 400)  # too common
        self.assertEqual(self.register(password="asha@example.com").status_code, 400)  # too similar to the email
        self.assertEqual(self.register(username="a b").status_code, 400)
        self.assertEqual(self.register(email="nope").status_code, 400)
        self.assertEqual(self.register().status_code, 201)
        self.assertEqual(self.register().status_code, 400)  # same username
        self.assertEqual(self.register(username="asha2", email="ASHA@example.com").status_code, 400)  # same email

    def test_wrong_password_and_throttle(self):
        self.register()
        self.assertEqual(self.c.post("/api/auth/login/", {"username": "asha", "password": "wrong"}, format="json").status_code, 401)
        codes = [self.c.post("/api/auth/login/", {"username": "asha", "password": "wrong"}, format="json").status_code for _ in range(12)]
        self.assertIn(429, codes)  # guessing is slowed down

    def test_profile_and_password_change(self):
        self.register()
        self.register(username="ravi", email="ravi@example.com")
        tok = self.c.post("/api/auth/login/", {"username": "asha", "password": GOOD}, format="json").json()["access"]
        self.c.credentials(HTTP_AUTHORIZATION="Bearer " + tok)
        self.assertEqual(self.c.patch("/api/auth/me/", {"first_name": "Asha K"}, format="json").json()["first_name"], "Asha K")
        self.assertEqual(self.c.patch("/api/auth/me/", {"email": "ravi@example.com"}, format="json").status_code, 400)
        self.assertEqual(self.c.patch("/api/auth/me/", {"username": "hacker"}, format="json").json()["username"], "asha")  # read-only
        pw = lambda o, n: self.c.post("/api/auth/change-password/", {"old_password": o, "new_password": n}, format="json")
        self.assertEqual(pw("wrong", "N3w-passw0rd-xyz").status_code, 400)
        self.assertEqual(pw(GOOD, GOOD).status_code, 400)
        self.assertEqual(pw(GOOD, "12345678").status_code, 400)
        self.assertEqual(pw(GOOD, "N3w-passw0rd-xyz").status_code, 200)
        self.c.credentials()
        self.assertEqual(self.c.post("/api/auth/login/", {"username": "asha", "password": GOOD}, format="json").status_code, 401)
        self.assertEqual(self.c.post("/api/auth/login/", {"username": "asha", "password": "N3w-passw0rd-xyz"}, format="json").status_code, 200)

    def test_refresh_token(self):
        self.register()
        refresh = self.c.post("/api/auth/login/", {"username": "asha", "password": GOOD}, format="json").json()["refresh"]
        r = self.c.post("/api/auth/refresh/", {"refresh": refresh}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertIn("access", r.json())
        self.assertEqual(self.c.post("/api/auth/refresh/", {"refresh": "garbage"}, format="json").status_code, 401)

    def test_registration_can_be_switched_off(self):
        with self.settings(ALLOW_REGISTRATION=False):
            self.assertEqual(self.register().status_code, 403)
