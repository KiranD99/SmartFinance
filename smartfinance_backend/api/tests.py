"""Statement import tests. Run with: python manage.py test api"""
import io
from datetime import date

from django.test import TestCase

from .importers import ImportError_, parse_statement
from .models import Transaction


def _pdf(lines_per_page):
    """A minimal text-only PDF (standard Helvetica, no ruled tables), one list of lines per page."""
    objs = []  # object bodies in order; object numbers start at 1

    def add(body):
        objs.append(body)
        return len(objs)

    font = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
    page_ids = []
    pages_id = len(objs) + 1 + 2 * len(lines_per_page)  # object number the /Pages node will get
    for lines in lines_per_page:
        text = "BT /F1 10 Tf 14 TL 40 800 Td " + " ".join(
            "(" + ln.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)") + ") Tj T*" for ln in lines
        ) + " ET"
        content = add(f"<< /Length {len(text)} >>\nstream\n{text}\nendstream")
        page_ids.append(add(
            f"<< /Type /Page /Parent {pages_id} 0 R /MediaBox [0 0 595 842] "
            f"/Resources << /Font << /F1 {font} 0 R >> >> /Contents {content} 0 R >>"
        ))
    assert add("<< /Type /Pages /Kids [" + " ".join(f"{i} 0 R" for i in page_ids) + f"] /Count {len(page_ids)} >>") == pages_id
    root = add(f"<< /Type /Catalog /Pages {pages_id} 0 R >>")

    out = b"%PDF-1.4\n"
    offsets = []
    for n, body in enumerate(objs, 1):
        offsets.append(len(out))
        out += f"{n} 0 obj\n{body}\nendobj\n".encode("latin-1")
    xref = len(out)
    out += f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode()
    out += "".join(f"{o:010d} 00000 n \n" for o in offsets).encode()
    out += f"trailer\n<< /Size {len(objs) + 1} /Root {root} 0 R >>\nstartxref\n{xref}\n%%EOF".encode()
    return out


PHONEPE_LIKE = [
    [
        "Transaction Statement for 9999999999",
        "Date Transaction Details Type Amount",
        "Dec 13, 2026 Paid to Corner Cafe DEBIT Rs.118",
        "10:03 PM Transaction ID T1",
        "Paid by Someone",
        "Dec 12, 2026 Received from A Friend CREDIT Rs.20,000",
        "05:48 PM Transaction ID T2",
        "Page 1 of 2",
        "This is a system generated statement. support.phonepe.com/statement",
    ],
    [
        "Date Transaction Details Type Amount",
        "Nov 30, 2026 Paid to A Very Long Merchant Name That",
        "Wraps Onto The Next Line DEBIT Rs.1,234.50",
        "09:00 AM Transaction ID T3",
        "Page 2 of 2",
    ],
]


class TextBlockPdfTests(TestCase):
    def test_phonepe_style_pdf_without_tables(self):
        r = parse_statement("statement.pdf", _pdf(PHONEPE_LIKE))
        self.assertEqual(r["platform"], "PhonePe")
        self.assertEqual(r["summary"]["count"], 3)
        by_desc = {x["description"]: x for x in r["rows"]}
        cafe = by_desc["Paid to Corner Cafe"]
        self.assertEqual((cafe["type"], cafe["amount"], cafe["date"]), ("expense", "118.00", "2026-12-13"))
        friend = by_desc["Received from A Friend"]
        self.assertEqual((friend["type"], friend["amount"]), ("income", "20000.00"))
        self.assertEqual(r["summary"]["expense"], "1352.50")

    def test_wrapped_description_is_rejoined(self):
        r = parse_statement("s.pdf", _pdf(PHONEPE_LIKE))
        self.assertTrue(any(x["description"].endswith("Wraps Onto The Next Line") and x["amount"] == "1234.50" for x in r["rows"]))

    def test_already_imported_rows_are_flagged_as_duplicates(self):
        Transaction.objects.create(description="Paid to Corner Cafe", category="Food", amount="118.00",
                                   type="expense", date=date(2026, 12, 13))
        r = parse_statement("s.pdf", _pdf(PHONEPE_LIKE))
        self.assertEqual(r["summary"]["duplicates"], 1)

    def test_pdf_without_transactions_gives_a_clear_message(self):
        with self.assertRaises(ImportError_) as ctx:
            parse_statement("s.pdf", _pdf([["Just some text", "nothing to import here"]]))
        self.assertIn("Couldn't find any transactions", str(ctx.exception))
