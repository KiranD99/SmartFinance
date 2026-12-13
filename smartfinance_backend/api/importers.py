"""Parse bank / UPI-app statements (CSV, Excel, text PDF) into transaction rows.

Nothing here writes to the database. parse_statement() returns a preview that the
user reviews; the confirm endpoint saves it.
"""
import csv
import io
import re
from datetime import date, datetime
from decimal import Decimal, InvalidOperation

from .models import Transaction

MAX_BYTES = 5 * 1024 * 1024
MAX_ROWS = 5000

# Platform detection: marker text (lower-case) searched in the file's header area.
PLATFORM_MARKERS = [
    ("PhonePe", ["phonepe"]),
    ("Paytm", ["paytm"]),
    ("Google Pay", ["google pay", "gpay"]),
    ("HDFC Bank", ["hdfc bank"]),
    ("SBI", ["state bank of india", "sbi"]),
    ("ICICI Bank", ["icici bank"]),
    ("Axis Bank", ["axis bank"]),
    ("Kotak", ["kotak"]),
]

# Header keyword -> logical column. Checked in this order; first match wins per header.
HEADER_KEYWORDS = [
    ("date", ["transaction date", "txn date", "value date", "date", "time"]),
    ("debit", ["withdrawal", "debit", "paid out", "dr amount", "amount debited"]),
    ("credit", ["deposit", "credit", "paid in", "cr amount", "amount credited"]),
    ("type", ["dr/cr", "cr/dr", "transaction type", "txn type", "type"]),
    ("amount", ["amount", "amt"]),
    ("description", ["narration", "description", "particulars", "details",
                     "remarks", "transaction details", "paid to", "merchant"]),
]

CATEGORY_KEYWORDS = {
    "Food": ["swiggy", "zomato", "restaurant", "cafe", "dominos", "pizza", "mcdonald", "kfc", "bakery", "food"],
    "Transportation": ["uber", "ola", "rapido", "metro", "irctc", "fuel", "petrol", "diesel", "fastag", "redbus"],
    "Bills & Utilities": ["electricity", "recharge", "jio", "airtel", "vodafone", "bsnl", "broadband", "gas", "water bill", "dth", "bill"],
    "Shopping": ["amazon", "flipkart", "myntra", "ajio", "meesho", "bigbasket", "blinkit", "zepto", "dmart", "mart"],
    "Entertainment": ["bookmyshow", "pvr", "inox", "movie", "game"],
    "Health": ["pharmacy", "apollo", "medplus", "hospital", "clinic", "1mg", "pharmeasy", "medical"],
    "Education": ["school", "college", "tuition", "course", "udemy", "coursera", "fees"],
    "Rent": ["rent"],
    "Travel": ["makemytrip", "goibibo", "cleartrip", "airlines", "indigo", "hotel", "oyo"],
    "Subscriptions": ["netflix", "spotify", "prime", "hotstar", "youtube", "subscription"],
}
INCOME_KEYWORDS = {
    "Salary": ["salary", "payroll"],
    "Freelance": ["freelance"],
    "Business": ["business"],
    "Investment": ["dividend", "interest", "mutual fund", "redemption"],
    "Gift": ["gift"],
}

DATE_FORMATS = [
    "%d/%m/%Y", "%d-%m-%Y", "%d/%m/%y", "%d-%m-%y", "%d.%m.%Y",
    "%d %b %Y", "%d-%b-%Y", "%d-%b-%y", "%b %d, %Y", "%d %B %Y",
    "%Y-%m-%d", "%Y/%m/%d",
]


class ImportError_(Exception):
    """User-facing parse problem."""


def parse_date(value):
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    text = str(value or "").strip()
    if not text:
        return None
    text = re.sub(r"\s+\d{1,2}:\d{2}(:\d{2})?\s*([AaPp][Mm])?$", "", text)  # drop trailing time
    for fmt in DATE_FORMATS:
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    return None


def parse_amount(value):
    """Return Decimal (sign preserved) or None."""
    if value is None:
        return None
    if isinstance(value, (int, float, Decimal)):
        return Decimal(str(value))
    text = str(value).strip()
    if not text or text in {"-", "--"}:
        return None
    negative = text.startswith("(") and text.endswith(")") or text.startswith("-") or bool(re.search(r"\bdr\b", text, re.I))
    cleaned = re.sub(r"(?i)rs\.?|inr|₹|dr|cr|[,\s()+-]", "", text)
    try:
        number = Decimal(cleaned)
    except InvalidOperation:
        return None
    return -number if negative else number


def _norm(cell):
    return re.sub(r"\s+", " ", str(cell if cell is not None else "")).strip()


# ---------- file readers: return (list of rows (list of cell values), header_text) ----------

def _read_csv(data):
    for enc in ("utf-8-sig", "utf-16", "cp1252"):
        try:
            text = data.decode(enc)
            break
        except UnicodeError:
            continue
    else:
        raise ImportError_("Could not read the file's text encoding.")
    try:
        dialect = csv.Sniffer().sniff(text[:4096], delimiters=",;\t|")
    except csv.Error:
        dialect = csv.excel
    return list(csv.reader(io.StringIO(text), dialect))


def _read_xlsx(data):
    from openpyxl import load_workbook
    try:
        wb = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    except Exception:
        raise ImportError_("Could not open the Excel file.")
    ws = wb.worksheets[0]
    return [list(r) for r in ws.iter_rows(values_only=True)]


MAX_PDF_PAGES = 300

# One transaction per block of text lines (PhonePe and similar apps), e.g.
#   Dec 13, 2026 Paid to Some Shop DEBIT ₹118
#   10:03 PM Transaction ID T2612...
_DATE_PAT = (
    r"(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}"            # 13/12/2026, 13-12-26
    r"|\d{1,2}[ -][A-Za-z]{3,9},? \d{2,4}"          # 13 Dec 2026, 13 Dec, 2026
    r"|[A-Za-z]{3,9} \d{1,2},? \d{4})"              # Dec 13, 2026
)
_BLOCK_START = re.compile(
    rf"^({_DATE_PAT})\s+(.+?)\s+(DEBIT|CREDIT)\s+(?:₹|Rs\.?|INR)?\s*([\d,]+(?:\.\d{{1,2}})?)\s*$",
    re.IGNORECASE,
)
_TIME_LINE = re.compile(r"^\d{1,2}:\d{2}(:\d{2})?\s*([AP]M)?\b", re.IGNORECASE)


def _text_block_rows(page_texts):
    """Rows for the usual column mapper, built from 'date ... DEBIT/CREDIT amount' text blocks.
    A description that wraps onto the next line is joined back together."""
    rows = []
    starts_with_date = re.compile(rf"^{_DATE_PAT}\s")
    for text in page_texts:
        current = None   # block being filled (description may wrap after the amount)
        pending = None   # a dated line whose type/amount is on the next line
        for raw in text.splitlines():
            line = raw.strip()
            m = _BLOCK_START.match(line)
            if m is None and pending is not None:
                m = _BLOCK_START.match(pending + " " + line)  # name wrapped before the amount
            pending = None
            if m:
                current = [m.group(1), m.group(2).strip(), m.group(3).upper(), m.group(4)]
                rows.append(current)
            elif starts_with_date.match(line):
                pending = line
                current = None
            elif current is not None:
                if _TIME_LINE.match(line) or not line:
                    current = None  # the details part of the block starts here
                elif not re.match(r"^(page \d+ of \d+|this is a system generated|date\b)", line, re.I):
                    current[1] += " " + line  # wrapped description
    if rows:
        rows.insert(0, ["Date", "Description", "Type", "Amount"])
    return rows


def _read_pdf(data):
    import pdfplumber
    rows, text, page_texts = [], "", []
    try:
        with pdfplumber.open(io.BytesIO(data)) as pdf:
            for i, page in enumerate(pdf.pages[:MAX_PDF_PAGES]):
                page_text = page.extract_text() or ""
                page_texts.append(page_text)
                if i == 0:
                    text = page_text
                if i < 50:  # ruled bank tables are small; the text-block reader below has no such limit
                    for table in page.extract_tables():
                        rows.extend(table)
    except Exception as exc:
        name = type(exc).__name__
        if "Password" in name or "Encrypt" in str(exc):
            raise ImportError_("Password-protected PDFs aren't supported yet.")
        raise ImportError_("Could not read the PDF.")
    if not rows:
        rows = _text_block_rows(page_texts)
    if not rows:
        raise ImportError_(
            "Couldn't find any transactions in this PDF. It may be a scanned/image PDF or a layout "
            "we don't recognise - try the CSV/Excel version instead."
        )
    return rows, text


def detect_kind(filename, data):
    name = (filename or "").lower()
    if data[:4] == b"%PDF" or name.endswith(".pdf"):
        return "pdf"
    if data[:2] == b"PK" or name.endswith((".xlsx", ".xlsm")):
        return "xlsx"
    if name.endswith((".csv", ".txt", ".tsv")):
        return "csv"
    raise ImportError_("Unsupported file type. Upload a CSV, Excel (.xlsx) or text-based PDF.")


# ---------- column mapping ----------

def _map_header(header):
    mapping, used = {}, set()
    for idx, cell in enumerate(header):
        h = _norm(cell).lower()
        if not h:
            continue
        for logical, words in HEADER_KEYWORDS:
            if logical in mapping:
                continue
            if any(w in h for w in words):
                mapping[logical] = idx
                used.add(idx)
                break
    return mapping


def _find_header(rows):
    """First row (within the top 40) that maps to a date column plus an amount-ish column."""
    for i, row in enumerate(rows[:40]):
        m = _map_header(row)
        if "date" in m and ("amount" in m or "debit" in m or "credit" in m) and "description" in m:
            return i, m
    return None, {}


def detect_platform(header_text):
    low = header_text.lower()
    for name, markers in PLATFORM_MARKERS:
        if any(re.search(r"\b" + re.escape(m) + r"\b", low) for m in markers):
            return name
    return "Unknown"


def guess_category(description, tx_type):
    low = description.lower()
    table = CATEGORY_KEYWORDS if tx_type == "expense" else INCOME_KEYWORDS
    for category, words in table.items():
        if any(w in low for w in words):
            return category
    return "Other"


def parse_statement(filename, data, override_mapping=None, override_platform=None):
    if len(data) > MAX_BYTES:
        raise ImportError_("File is too large (max 5 MB).")
    kind = detect_kind(filename, data)
    pdf_text = ""
    if kind == "csv":
        rows = _read_csv(data)
    elif kind == "xlsx":
        rows = _read_xlsx(data)
    else:
        rows, pdf_text = _read_pdf(data)

    rows = [r for r in rows if any(_norm(c) for c in r)]
    if len(rows) > MAX_ROWS:
        raise ImportError_(f"Too many rows (max {MAX_ROWS}).")

    header_idx, mapping = _find_header(rows)
    if override_mapping:
        mapping = {k: int(v) for k, v in override_mapping.items() if v not in (None, "")}
        header_idx = header_idx if header_idx is not None else 0
    if header_idx is None:
        # Let the UI show a column mapper using the first row as the header guess.
        return {
            "kind": kind, "platform": override_platform or "Unknown", "confidence": "low",
            "needs_mapping": True, "columns": [_norm(c) for c in rows[0]] if rows else [],
            "sample": [[_norm(c) for c in r] for r in rows[1:6]],
            "mapping": {}, "rows": [], "summary": None, "skipped": 0,
        }

    header_text = pdf_text + " " + " ".join(_norm(c) for r in rows[: header_idx + 1] for c in r)
    platform = override_platform or detect_platform(header_text)
    confidence = "high" if platform != "Unknown" else "medium"

    # Positive amounts only mean "income" if the file uses signed amounts (some negatives present).
    ai = mapping.get("amount")
    signed = ai is not None and any(
        (parse_amount(r[ai]) or 0) < 0 for r in rows[header_idx + 1:] if ai < len(r)
    )

    out, skipped = [], 0
    for r in rows[header_idx + 1:]:
        def cell(key):
            i = mapping.get(key)
            return r[i] if i is not None and i < len(r) else None

        tx_date = parse_date(cell("date"))
        desc = _norm(cell("description"))
        if not tx_date or not desc:
            skipped += 1  # opening balance lines, totals, page footers, etc.
            continue

        debit, credit = parse_amount(cell("debit")), parse_amount(cell("credit"))
        amount = parse_amount(cell("amount"))
        if debit or credit:
            if credit and credit != 0:
                tx_type, value = "income", abs(credit)
            else:
                tx_type, value = "expense", abs(debit)
        elif amount is not None and amount != 0:
            marker = _norm(cell("type")).lower()
            raw = _norm(cell("amount")).lower()
            if marker.startswith(("cr", "credit", "income", "received")) or raw.endswith("cr"):
                tx_type = "income"
            elif marker.startswith(("dr", "debit", "expense", "paid", "sent")) or raw.endswith("dr"):
                tx_type = "expense"
            else:
                tx_type = "income" if (signed and amount > 0) else "expense"
            value = abs(amount)
        else:
            skipped += 1
            continue
        if value >= Decimal("100000000"):
            skipped += 1
            continue

        out.append({
            "date": tx_date.isoformat(),
            "description": desc[:255],
            "amount": str(value.quantize(Decimal("0.01"))),
            "type": tx_type,
            "category": guess_category(desc, tx_type),
        })

    mark_duplicates(out)
    total_in = sum(Decimal(r["amount"]) for r in out if r["type"] == "income")
    total_out = sum(Decimal(r["amount"]) for r in out if r["type"] == "expense")
    return {
        "kind": kind, "platform": platform, "confidence": confidence, "needs_mapping": False,
        "columns": [_norm(c) for c in rows[header_idx]], "mapping": mapping,
        "rows": out, "skipped": skipped,
        "summary": {
            "count": len(out), "income": str(total_in), "expense": str(total_out),
            "net": str(total_in - total_out),
            "duplicates": sum(1 for r in out if r["duplicate"]),
        },
    }


def mark_duplicates(rows):
    """Flag rows that already exist in the DB (same date, amount, description, type)."""
    if not rows:
        return
    dates = [r["date"] for r in rows]
    existing = set(
        Transaction.objects.filter(date__gte=min(dates), date__lte=max(dates))
        .values_list("date", "amount", "description", "type")
    )
    existing = {(d.isoformat(), str(a), desc, t) for d, a, desc, t in existing}
    for r in rows:
        r["duplicate"] = (r["date"], r["amount"], r["description"], r["type"]) in existing
