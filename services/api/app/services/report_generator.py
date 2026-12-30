"""CSV and PDF Report Generation from persisted database records."""
from __future__ import annotations

import csv
import io
from datetime import datetime, timezone
from typing import Any

from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


def generate_csv_bytes(headers: list[str], rows: list[list[Any]]) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(headers)
    for r in rows:
        writer.writerow(["" if v is None else v for v in r])
    return buf.getvalue().encode("utf-8-sig")


def generate_pdf_bytes(
    title: str,
    subtitle: str,
    summary_pairs: list[tuple[str, str]],
    table_headers: list[str],
    table_rows: list[list[Any]],
) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, title=title)
    styles = getSampleStyleSheet()
    story = [
        Paragraph(f"<b>ConstructTwinAI-5G</b> — {title}", styles["Title"]),
        Paragraph(subtitle, styles["Normal"]),
        Paragraph(f"Generated: {datetime.now(timezone.utc).isoformat()}", styles["Italic"]),
        Spacer(1, 12),
    ]

    if summary_pairs:
        sdata = [["Metric", "Value"]] + [[k, str(v)] for k, v in summary_pairs]
        st = Table(sdata, colWidths=[220, 260])
        st.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0B1324")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.whitesmoke, colors.white]),
        ]))
        story.append(st)
        story.append(Spacer(1, 16))

    if table_headers and table_rows:
        tdata = [table_headers] + [[str(c)[:40] for c in r] for r in table_rows[:40]]
        col_w = 480.0 / max(1, len(table_headers))
        t = Table(tdata, colWidths=[col_w] * len(table_headers))
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0E7490")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.lightgrey),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.whitesmoke, colors.white]),
        ]))
        story.append(t)

    story.append(Spacer(1, 14))
    story.append(Paragraph(
        "Provenance Notice: Data shown in this report is retrieved directly from the ConstructTwinAI-5G database. "
        "Items tagged SIMULATED originate from controlled testbed simulators and are not commercial field measurements.",
        styles["Italic"],
    ))
    doc.build(story)
    return buf.getvalue()
