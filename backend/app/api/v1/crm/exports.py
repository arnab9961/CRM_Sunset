import io
from xml.sax.saxutils import escape

from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from reportlab.lib import colors
from reportlab.lib.pagesizes import landscape, A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from fastapi.responses import StreamingResponse


_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def safe_cell(value):
    """Neutralise spreadsheet formula injection for text cells."""
    if isinstance(value, str) and value.startswith(_FORMULA_PREFIXES):
        return "'" + value
    return value


def xlsx_response(
    filename: str,
    columns: list[tuple[str, str]],
    rows: list[dict],
    summary: dict | None = None,
) -> StreamingResponse:
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Export"
    header_fill = PatternFill("solid", fgColor="12355B")
    for index, (_, label) in enumerate(columns, start=1):
        cell = sheet.cell(row=1, column=index, value=safe_cell(label))
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = header_fill
    for row_index, row in enumerate(rows, start=2):
        for column_index, (key, _) in enumerate(columns, start=1):
            value = row.get(key)
            if isinstance(value, (dict, list)):
                value = str(value)
            sheet.cell(row=row_index, column=column_index, value=safe_cell(value))
    for index, (_, label) in enumerate(columns, start=1):
        sheet.column_dimensions[sheet.cell(row=1, column=index).column_letter].width = max(14, min(34, len(label) + 8))
    if summary:
        summary_sheet = workbook.create_sheet("Summary")
        for row_index, (key, value) in enumerate(summary.items(), start=1):
            summary_sheet.cell(row=row_index, column=1, value=safe_cell(str(key))).font = Font(bold=True)
            if isinstance(value, (dict, list)):
                value = str(value)
            summary_sheet.cell(row=row_index, column=2, value=safe_cell(value))
        summary_sheet.column_dimensions["A"].width = 28
        summary_sheet.column_dimensions["B"].width = 40
    buffer = io.BytesIO()
    workbook.save(buffer)
    buffer.seek(0)
    return _stream(buffer, filename, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")


def pdf_response(title: str, columns: list[tuple[str, str]], rows: list[dict], summary: dict | None = None) -> StreamingResponse:
    buffer = io.BytesIO()
    document = SimpleDocTemplate(
        buffer, pagesize=landscape(A4), title=title, leftMargin=18, rightMargin=18, topMargin=24, bottomMargin=24
    )
    styles = getSampleStyleSheet()
    font_size = 7 if len(columns) <= 10 else 6 if len(columns) <= 16 else 5
    cell_style = ParagraphStyle("cell", parent=styles["Normal"], fontSize=font_size, leading=font_size + 2)
    head_style = ParagraphStyle("head", parent=cell_style, textColor=colors.white, fontName="Helvetica-Bold")
    story = [Paragraph(escape(title), styles["Title"]), Spacer(1, 6)]
    if summary:
        for key, value in summary.items():
            story.append(Paragraph(f"<b>{escape(str(key))}:</b> {escape(str(value))}", cell_style))
        story.append(Spacer(1, 8))

    def text(value) -> str:
        return "" if value is None else escape(str(value))

    data = [[Paragraph(escape(label), head_style) for _, label in columns]]
    for row in rows[:3000]:
        data.append([Paragraph(text(row.get(key)), cell_style) for key, _ in columns])
    table = Table(data, repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#12355B")),
                ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#E4E7EC")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F6F7F9")]),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 3),
                ("RIGHTPADDING", (0, 0), (-1, -1), 3),
            ]
        )
    )
    story.append(table)
    if len(rows) > 3000:
        story.append(Spacer(1, 6))
        story.append(Paragraph(f"Only the first 3000 of {len(rows)} rows are shown. Use the Excel export for everything.", cell_style))
    document.build(story)
    buffer.seek(0)
    return _stream(buffer, f"{title.lower().replace(' ', '-').replace('/', '-')}.pdf", "application/pdf")


def _stream(buffer: io.BytesIO, filename: str, media_type: str) -> StreamingResponse:
    return StreamingResponse(
        buffer,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
