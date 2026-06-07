"""Turn an uploaded file into something the LLM can read:
either an image data-URL (for vision) or extracted text (tables / PDF / CSV)."""

import base64
import csv
import io

IMAGE_TYPES = {"image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif"}
IMAGE_EXTS = (".png", ".jpg", ".jpeg", ".webp", ".gif")


def is_image(filename: str | None, content_type: str | None) -> bool:
    if content_type and content_type.lower() in IMAGE_TYPES:
        return True
    if filename and filename.lower().endswith(IMAGE_EXTS):
        return True
    return False


def image_data_url(data: bytes, content_type: str | None) -> str:
    ct = (content_type or "image/png").lower()
    if ct == "image/jpg":
        ct = "image/jpeg"
    b64 = base64.b64encode(data).decode()
    return f"data:{ct};base64,{b64}"


def extract_text(filename: str | None, content_type: str | None, data: bytes) -> str:
    """Best-effort text extraction for non-image files. Returns a compact text blob."""
    name = (filename or "").lower()

    if name.endswith(".pdf") or content_type == "application/pdf":
        return _pdf_text(data)
    if name.endswith((".xlsx", ".xlsm")) or "spreadsheetml" in (content_type or ""):
        return _xlsx_text(data)
    if name.endswith((".csv", ".tsv")) or content_type in ("text/csv", "text/tab-separated-values"):
        return _csv_text(data, sep="\t" if name.endswith(".tsv") else ",")
    # Fallback: try utf-8/cp1251 plain text
    return _plain_text(data)


def _plain_text(data: bytes) -> str:
    for enc in ("utf-8", "cp1251", "latin-1"):
        try:
            return data.decode(enc)[:20000]
        except UnicodeDecodeError:
            continue
    return data.decode("utf-8", errors="replace")[:20000]


def _csv_text(data: bytes, sep: str = ",") -> str:
    text = _plain_text(data)
    rows = list(csv.reader(io.StringIO(text), delimiter=sep))
    lines = [" | ".join(cell.strip() for cell in row) for row in rows[:500]]
    return "\n".join(lines)


def _xlsx_text(data: bytes) -> str:
    try:
        from openpyxl import load_workbook
    except ImportError:
        return "[xlsx parsing unavailable]"
    wb = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    out: list[str] = []
    for ws in wb.worksheets:
        out.append(f"# Лист: {ws.title}")
        for i, row in enumerate(ws.iter_rows(values_only=True)):
            if i > 500:
                out.append("…")
                break
            cells = [str(c) if c is not None else "" for c in row]
            if any(cells):
                out.append(" | ".join(cells))
    return "\n".join(out)


def _pdf_text(data: bytes) -> str:
    try:
        from pypdf import PdfReader
    except ImportError:
        return "[pdf parsing unavailable]"
    reader = PdfReader(io.BytesIO(data))
    parts = []
    for page in reader.pages[:30]:
        parts.append(page.extract_text() or "")
    return "\n".join(parts)[:20000]
