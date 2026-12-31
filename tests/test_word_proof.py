"""The word-for-word proof, line-end hyphens and the e-book, on real files."""
import re
import zipfile
from pathlib import Path

import docx
import fitz
import pytest
from lxml import etree

from src.docx.epub_export import docx_to_epub
from src.pipeline.phase1_pipeline import run_pipeline
from src.utils.line_breaks import LineBreaks
from src.validation.word_proof import prove_words

PAPERS = Path("samples/benchmark/pdfs")
SMALL = PAPERS / "5.Teachingas a profession_Calderhead.pdf"
LARGE = PAPERS / "7.brinkman-learner-centred-education-reform-india-missing-beliefs.pdf"


@pytest.fixture(scope="module")
def converted(tmp_path_factory):
    return run_pipeline(LARGE, tmp_path_factory.mktemp("out"), enable_ocr=False)


def _prove(result, docx_path=None):
    document = result.document
    return prove_words(docx_path or result.docx_path, document.source_pdf_path, document.blocks, document.images)


def test_every_word_of_a_real_paper_is_accounted_for(converted):
    proof = _prove(converted)
    assert proof["status"] == "checked"
    assert proof["matched"] == proof["total"] > 8000
    assert proof["places"] == 0 and proof["left_out"] > 0


def test_one_changed_one_lost_and_one_invented_word_are_each_found(converted, tmp_path):
    word = docx.Document(str(converted.docx_path))
    runs = [r for p in word.paragraphs for r in p.runs if p.style.name == "Normal"]
    changed = next(r for r in runs if " beliefs " in r.text)
    changed.text = changed.text.replace(" beliefs ", " beleifs ", 1)
    lost = next(r for r in runs if " not " in r.text and r is not changed)
    lost.text = lost.text.replace(" not ", " ", 1)
    runs[-1].text += " zebra"
    word.save(str(tmp_path / "edited.docx"))

    proof = _prove(converted, tmp_path / "edited.docx")
    assert proof["total"] - proof["matched"] == 2
    assert [(c["words"], c["now"]) for c in proof["changed"]] == [("beliefs", "beleifs")]
    assert [m["words"] for m in proof["missing"]] == ["not"]
    assert [a["words"] for a in proof["added"]] == ["zebra"]


def test_a_word_broken_across_the_page_is_whole_again(tmp_path):
    """Found by the proof itself, in Bruner's chapter ("multipli-cation")."""
    lines = ["A lesson can begin with counting and end with simple multiplication,", "which most of the class had met before in one form or another at home."]
    ends = "The teacher then asked what everybody understood by the word multipli-"
    starts = ["cation when it is written on the board, and nobody was in a hurry.", "The rest of the morning went into finding an answer they all liked."]
    pdf = fitz.open()
    for text in ([*lines * 6, ends], [*starts, *lines * 6]):
        page = pdf.new_page()
        for i, line in enumerate(text):
            page.insert_text((72, 90 + i * 14), line, fontsize=11)
    pdf.save(tmp_path / "turn.pdf")
    result = run_pipeline(tmp_path / "turn.pdf", tmp_path / "out", enable_ocr=False)
    text = " ".join(p.text for p in docx.Document(str(result.docx_path)).paragraphs)
    assert "by the word multiplication when it is written on the board" in text
    assert _prove(result)["places"] == 0


def test_a_scan_is_never_called_a_match(converted, tmp_path):
    scan = fitz.open()
    page = scan.new_page()
    page.draw_rect(fitz.Rect(50, 50, 200, 200))
    scan.save(tmp_path / "scan.pdf")
    assert prove_words(converted.docx_path, tmp_path / "scan.pdf")["status"] == "scanned"
    assert prove_words(converted.docx_path, None)["status"] == "no_pdf"


def test_line_end_hyphens_go_only_when_the_word_is_whole_without_them():
    breaks = LineBreaks(["a different view of socio-economic life", "teacher and led and time", "effective-", "ness is rare"])
    assert breaks.join("a differ-", "ent view") == "a different view"
    assert breaks.join("their socio-", "economic life") == "their socio-economic life"
    assert breaks.join("a teacher-", "led class") == "a teacher-led class"
    assert breaks.join("of effective-", "ness") == "of effectiveness"
    assert breaks.join("in self-", "esteem") == "in self-esteem"
    assert breaks.join("the Western-", "Originating idea") == "the Western-Originating idea"
    assert breaks.join("two", "lines") == "two lines"


def test_the_ebook_is_well_formed_and_keeps_the_printed_pages(converted, tmp_path):
    book = docx_to_epub(converted.docx_path, tmp_path / "book.epub", 'Beliefs & "reform"', "en-GB", "S. Brinkmann")
    with zipfile.ZipFile(book) as epub:
        first = epub.infolist()[0]
        assert (first.filename, first.compress_type) == ("mimetype", zipfile.ZIP_STORED)
        parts = {n: epub.read(n) for n in epub.namelist() if n.endswith((".xhtml", ".opf", ".ncx"))}
    for data in parts.values():
        etree.fromstring(data)
    text = b"".join(v for k, v in parts.items() if "/text/ch" in k).decode("utf8")
    assert text.count('role="doc-pagebreak"') == 18
    assert parts["EPUB/nav.xhtml"].decode("utf8").count("#page-") == 18
    assert not re.search(r"<h[1-6][^>]*>\s*</h", text)
    assert "<th" in text and 'role="doc-noteref"' in text
    assert "pageNavigation" in parts["EPUB/content.opf"].decode("utf8") and "en-GB" in parts["EPUB/content.opf"].decode("utf8")


def test_flat_artwork_is_not_waved_through_as_decoration(tmp_path):
    from PIL import Image, ImageDraw

    from src.images.auto_alt_text import is_visually_empty

    picture = Image.new("RGB", (900, 480), "#bcd7e6")
    draw = ImageDraw.Draw(picture)
    draw.rectangle((0, 300, 900, 480), fill="#7fae63")
    draw.rectangle((200, 200, 300, 390), fill="#c0392b")
    picture.save(tmp_path / "drawing.png")
    Image.linear_gradient("L").resize((900, 300)).save(tmp_path / "residue.png")
    assert not is_visually_empty(str(tmp_path / "drawing.png"))
    assert is_visually_empty(str(tmp_path / "residue.png"))
