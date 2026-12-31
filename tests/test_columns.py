"""Two-column pages, however the PDF stores them (src/structure/columns.py)."""
import re
import textwrap

import docx
import fitz
import pytest

from src.pipeline.phase1_pipeline import run_pipeline
import src.accessibility.rules  # noqa: F401 - registers the rules
from src.accessibility.pipeline import evaluate_document
from src.structure.columns import reading_order_lines
from src.validation.word_proof import prove_words

PROSE = (
    "Teachers in the first group spoke at length about the way that lessons were planned, and most of them "
    "agreed that a question works better than a definition at the start of a lesson. The second visit took "
    "place in the winter term, when several classes had been merged and the rooms were noticeably louder. "
) * 5
OTHER = (
    "Parents were interviewed at home wherever that was possible, usually in the evening and always with an "
    "interpreter present. Their answers differ from those of the school in one important respect, which is "
    "the value they place on memorising a text before anyone tries to explain what the text might mean. "
) * 5


def _columns(texts, width, left=50, gutter=16):
    return [
        [(left + n * (width + gutter), 110 + i * 13, line) for i, line in enumerate(textwrap.wrap(text, int(width / 4.7))[:40])]
        for n, text in enumerate(texts)
    ]


def _across(columns):
    longest = max(map(len, columns))
    return [column[i] for i in range(longest) for column in columns if i < len(column)]


def _pdf(path, items, rules=(), stiles=()):
    document = fitz.open()
    page = document.new_page(width=595, height=842)
    page.insert_text((50, 60), "A Study of Two Schools and the Homes Around Them", fontsize=16, fontname="hebo")
    for x, y, text in items:
        page.insert_text((x, y), text, fontsize=9.5, fontname="helv")
    for y in rules:
        page.draw_line((48, y), (545, y))
    for x in stiles:
        page.draw_line((x, rules[0]), (x, rules[-1]))
    page.insert_text((292, 810), "12", fontsize=9)
    document.save(path)
    return path


def _repaired(path):
    with fitz.open(path) as document:
        return reading_order_lines(document[0]) is not None


def _issues(result):
    return {issue.rule_id for issue in result.document.validation_issues}


@pytest.mark.parametrize("texts, width", [((PROSE, OTHER), 240), ((PROSE, OTHER, PROSE[60:]), 154)])
def test_columns_stored_line_by_line_are_read_one_after_the_other(tmp_path, texts, width):
    columns = _columns(texts, width)
    straight = run_pipeline(_pdf(tmp_path / "straight.pdf", [i for c in columns for i in c]), tmp_path / "a", enable_ocr=False)
    crossed = run_pipeline(_pdf(tmp_path / "crossed.pdf", _across(columns)), tmp_path / "b", enable_ocr=False)

    def words(result):
        return re.findall(r"\w+", result.markdown_path.read_text(encoding="utf8"))

    assert words(crossed) == words(straight)
    assert "PAGE_009" in _issues(crossed)
    # Neither is an anomaly any more: one was right, the other has been put right.
    assert "PAGE_003" not in _issues(straight) | _issues(crossed)
    assert "PAGE_009" not in _issues(straight)


def test_tables_and_single_columns_are_left_alone(tmp_path):
    terms = [(50, 110 + i * 13, w) for i, w in enumerate("Aim Method Pupils Setting Length Result Cost Staff Year Place".split())]
    meanings = [(306, 110 + i * 13, w) for i, w in enumerate(textwrap.wrap(PROSE, 48)[:10])]
    columns = _columns((PROSE, OTHER), 240)
    assert not _repaired(_pdf(tmp_path / "short.pdf", _across([terms, meanings])))
    assert not _repaired(_pdf(tmp_path / "ruled.pdf", _across(columns), rules=range(98, 660, 26), stiles=(48, 298, 545)))
    assert not _repaired(_pdf(tmp_path / "one.pdf", _columns((PROSE,), 495)[0]))


def test_a_newsletter_with_a_table_below_its_columns(tmp_path):
    """Found by using the product as a customer: the table switched the repair off,
    and the word proof called the jumble a perfect match."""
    columns = [[(x, y, t) for x, y, t in c if y < 420] for c in _columns((PROSE, OTHER), 240)]
    path = tmp_path / "newsletter.pdf"
    document = fitz.open()
    page = document.new_page(width=595, height=842)
    page.insert_text((48, 64), "Green Valley School", fontsize=24, fontname="hebo")
    page.insert_text((50, 92), "Welcome back", fontsize=15, fontname="hebo")
    page.insert_text((306, 92), "Sports day", fontsize=15, fontname="hebo")
    for x, y, text in _across(columns):
        page.insert_text((x, y), text, fontsize=9.5, fontname="helv")
    page.insert_text((48, 610), "Fees for the term", fontsize=15, fontname="hebo")
    for r, row in enumerate([("Class", "Tuition", "Bus", "Due by"), ("1 to 5", "6,500", "1,200", "29 January"), ("6 to 8", "7,800", "1,200", "5 February")]):
        for c, text in enumerate(row):
            page.insert_text((54 + c * 124, 640 + r * 22), text, fontsize=10)
    for r in range(4):
        page.draw_line((48, 625 + r * 22), (544, 625 + r * 22))
    for c in range(5):
        page.draw_line((48 + c * 124, 625), (48 + c * 124, 691))
    document.save(path)

    result = run_pipeline(path, tmp_path / "out", enable_ocr=False)
    text = result.markdown_path.read_text(encoding="utf8")
    assert " ".join(t for _, _, t in columns[0]) in text
    assert " ".join(t for _, _, t in columns[1]) in text
    assert "| 1 to 5 | 6,500 | 1,200 | 29 January |" in text
    assert [h.text for h in result.document.headings if not h.is_page_marker] == ["Green Valley School", "Welcome back", "Sports day", "Fees for the term"]
    assert not [c for c in result.document.corrections if c.reason_code == "FRONT_MATTER_ROLE_UNRESOLVED"]
    outline = [(p.style.name, p.text) for p in docx.Document(str(result.docx_path)).paragraphs if p.style.name.startswith("Heading") and p.style.name != "Heading 6"]
    assert outline == [("Heading 1", "Green Valley School"), ("Heading 2", "Welcome back"), ("Heading 2", "Sports day"), ("Heading 2", "Fees for the term")]
    good = prove_words(result.docx_path, path, result.document.blocks, result.document.images, result.document.tables)
    assert good["out_of_order_pages"] == [] and good["matched"] == good["total"]

    reading_order = [e for e in evaluate_document(result.document).evaluations if e.rule_id == "READING_ORDER_001"]
    assert [e.outcome.value for e in reading_order] == ["pass"]

    # A title somebody typed for the table is neither an extra word nor cover for a lost one.
    table = result.document.tables[0].model_copy(update={"caption": "Fees for the term"})
    titled = docx.Document(str(result.docx_path))
    titled.add_paragraph("Fees for the term", style="Caption")
    titled.save(str(tmp_path / "titled.docx"))
    proof = prove_words(tmp_path / "titled.docx", path, result.document.blocks, result.document.images, [table])
    assert proof["places"] == 0

    jumbled = docx.Document()
    jumbled.add_paragraph(" ".join(t for _, _, t in _across(columns)))
    jumbled.save(str(tmp_path / "jumbled.docx"))
    assert prove_words(tmp_path / "jumbled.docx", path)["out_of_order_pages"] == [1]


def test_a_long_shaded_numbered_table_is_one_table(tmp_path):
    """Found by the word proof on a visitor's own file: the list of speakers was
    in the Word file twice, each name was a heading, and row 25 the page number."""
    path = tmp_path / "speakers.pdf"
    document = fitz.open()
    page = document.new_page(width=595, height=842)
    page.insert_text((200, 70), "Speakers 2026", fontsize=20, fontname="hebo")
    rows = [("#", "Name", "Role", "Company")] + [(str(n), f"Person {chr(64 + n)}", "Founder", f"Company {chr(64 + n)}") for n in range(1, 26)]
    for r, row in enumerate(rows):
        top = 110 + r * 25.5
        if r % 2 == 0:
            page.draw_rect(fitz.Rect(48, top, 547, top + 25.5), color=None, fill=(0.93, 0.95, 0.97))
        for x, text in zip((54, 83, 219, 394), row):
            page.insert_text((x, top + 16), text, fontsize=9, fontname="hebo" if x == 83 or r == 0 else "helv")
    for r in range(27):
        page.draw_line((48, 110 + r * 25.5), (547, 110 + r * 25.5), color=(0.8, 0.85, 0.9), width=0.5)
    for x in (48, 77, 213, 388, 547):
        page.draw_line((x, 110), (x, 110 + 26 * 25.5), color=(0.8, 0.85, 0.9), width=0.5)
    document.save(path)

    result = run_pipeline(path, tmp_path / "out", enable_ocr=False)
    assert [len(t.rows) for t in result.document.tables] == [26]
    assert [h.text for h in result.document.headings] == ["1", "Speakers 2026"]
    proof = prove_words(result.docx_path, path, result.document.blocks, result.document.images, result.document.tables)
    assert proof["places"] == 0
