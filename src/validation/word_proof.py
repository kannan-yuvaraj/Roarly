"""Word-for-word proof: is every word of the PDF in the Word file, unchanged?

Counts every occurrence, not distinct words, so one lost "not" shows up. The
PDF's own text layer is the witness; it is read again here and shares nothing
with the pipeline that wrote the DOCX. A word is looked for between the same
neighbours first, then on its own page, then anywhere (notes move).

Order is judged by the printed page, not by the order the PDF stores its text
in, which may itself be wrong: where one line sits right under another in the
same paragraph, the Word file must run on from the first to the second.

What it cannot show: a scanned page has no text layer to compare with, so it
is reported as unchecked, never as matching.
"""
from __future__ import annotations

import re
import unicodedata
from collections import Counter, defaultdict
from dataclasses import dataclass
from difflib import SequenceMatcher
from pathlib import Path
from typing import Any, Callable, Dict, Iterable, List, Optional, Sequence, Union

from docx import Document as open_docx
from docx.oxml.ns import qn

_TOKEN = re.compile(r"[^\W\d_]+|\d+")
_CONTEXT = 5
# "U S" and "L C E": Roarly spells initials out so they are read as letters.
_SPELLED_OUT = re.compile(r"\b([A-Z]) (?=[A-Z](?![a-z]))")
# A bullet drawn with a symbol font reads as one of these letters at the start of a line.
_BULLETS = set("oqnlu\u00a7\u00b7")
# The heading Roarly prints over the notes; the PDF may say "Notes" or nothing.
_NOTES_HEADING = re.compile(r"^((End|Foot)?notes)$", re.IGNORECASE)
MAX_SHOWN = 60


_NOTE_MARKS = {qn(f"w:{name}") for name in ("footnoteReference", "endnoteReference", "footnoteRef", "endnoteRef")}
_TEXT_NODES = (qn("w:t"), qn("m:t"), qn("w:tab"), qn("w:br"), *_NOTE_MARKS)


@dataclass
class _Word:
    text: str   # as written
    key: str    # as compared
    page: int
    found: bool = False
    breaks: bool = False    # ends a line with a hyphen
    optional: bool = False  # matched when it can be, never reported when it cannot
    caption: tuple = ()     # the whole caption this word is part of


def _keys(text: str) -> List[str]:
    text = unicodedata.normalize("NFKC", re.sub("[\u00bc-\u00be]", " ", text.replace("\u00ad", ""))).casefold()
    return _TOKEN.findall(text)


def _pdf_words(pdf: Any, blocks: Sequence[Any], images: Sequence[Any]) -> tuple:
    """(words to look for, how many were left out on purpose, unchecked pages)."""
    skip: Dict[int, List[Any]] = defaultdict(list)
    for item in list(blocks) + list(images):
        if getattr(item, "bbox", None) is not None and getattr(item, "suppressed", True):
            skip[item.page_number].append(item.bbox)
    words: List[_Word] = []
    left_out, unread = 0, []
    for page in pdf:
        number = page.number + 1
        entries = page.get_text("words")
        if not entries:
            if page.get_images() or page.get_drawings():
                unread.append(number)
            continue
        for x0, y0, x1, y1, text, _, _, position in entries:
            keys = _keys(text)
            x, y = (x0 + x1) / 2, (y0 + y1) / 2
            if any(b.x0 <= x <= b.x1 and b.y0 <= y <= b.y1 for b in skip[number]):
                left_out += len(keys)
                continue
            bullet = position == 0 and text.casefold() in _BULLETS
            words += [_Word(text, key, number, optional=bullet) for key in keys]
            if keys and text.rstrip("\u00ad").endswith("-"):
                words[-1].breaks = True
    return words, left_out, unread


def _docx_words(path: Path) -> List[_Word]:
    # Imported here: the audit is the one reader of Roarly's DOCX conventions.
    from src.validation.checklist_audit import _heading_level, _is_page_break
    from docx.text.paragraph import Paragraph

    document = open_docx(str(path))
    words: List[_Word] = []
    page = 1

    def add(text: str, number: int, caption: bool = False) -> None:
        # Written by Roarly. Not even matched: it must never stand in for a lost word.
        if text.startswith("Table summary: "):
            return
        own = bool(_NOTES_HEADING.match(text.strip()))
        if own:
            text = "Notes"
        whole = tuple(_keys(text)) if caption else ()
        for piece in _SPELLED_OUT.sub(r"\1", text).split():
            words.extend(_Word(piece, key, number, optional=own, caption=whole) for key in _keys(piece))

    notes = Counter()

    def text_of(paragraph: Any) -> str:
        out = []
        for node in paragraph.iter(*_TEXT_NODES):
            if node.tag in _NOTE_MARKS:  # Word numbers these itself, in order
                notes[node.tag] += 1
                out.append(f" {notes[node.tag]} ")
            else:
                out.append(" " if node.tag in (qn("w:tab"), qn("w:br")) else node.text or "")
        return "".join(out)

    for element in document.element.body.iter(qn("w:p")):
        paragraph = Paragraph(element, document)
        # Heading 6 is the printed page number Roarly writes itself.
        text = text_of(element)
        if _heading_level(paragraph) != 6:
            add(text, page, caption=paragraph.style is not None and paragraph.style.name == "Caption")
        if _is_page_break(paragraph):
            page += 1
    for part in document.part.package.iter_parts():
        if str(part.partname) in ("/word/footnotes.xml", "/word/endnotes.xml"):
            from lxml import etree

            for note in etree.fromstring(part.blob).iter(qn("w:p")):
                add(text_of(note), 0)
    return words


def _without_typed_titles(source: List[_Word], target: List[_Word], tables: Sequence[Any]) -> List[_Word]:
    """Drop the title a person gave a table: those words were never in the PDF,
    and must not stand in for a lost word. A caption the PDF does print stays."""

    def times(words: List[_Word], title: tuple) -> int:
        keys = [word.key for word in words]
        return sum(tuple(keys[i:i + len(title)]) == title for i in range(len(keys)))

    titles = {tuple(_keys(table.caption)) for table in tables if table.caption} - {()}
    typed = {title for title in titles if times(target, title) > times(source, title)}
    return [word for word in target if word.caption not in typed]


def _mend_line_ends(source: List[_Word], target: List[_Word]) -> List[_Word]:
    """"differ-" + "ent" at a line end is one word wherever the Word file has it as one."""
    spare = Counter(word.key for word in target)
    spare.subtract(word.key for word in source)
    mended: List[_Word] = []
    index = 0
    while index < len(source):
        word = source[index]
        following = source[index + 1] if index + 1 < len(source) else None
        if word.breaks and following and spare[word.key + following.key] > 0:
            spare[word.key + following.key] -= 1
            mended.append(_Word(word.text.rstrip("-\u00ad") + following.text, word.key + following.key, word.page))
            index += 2
            continue
        mended.append(word)
        index += 1
    return mended


def _match(source: List[_Word], target: List[_Word], by: Callable[[List[_Word]], List[Any]]) -> None:
    pool: Dict[Any, List[_Word]] = defaultdict(list)
    for word, key in reversed(list(zip(target, by(target)))):
        if not word.found:
            pool[key].append(word)
    for word, key in zip(source, by(source)):
        waiting = pool.get(key)
        if not word.found and waiting:
            word.found = waiting.pop().found = True


def _by_neighbours(words: List[_Word]) -> List[Any]:
    keys = [word.key for word in words]
    return list(zip([""] + keys, keys, keys[1:] + [""]))


def _by_page(words: List[_Word]) -> List[Any]:
    return [(word.page, word.key) for word in words]


def _anywhere(words: List[_Word]) -> List[Any]:
    return [word.key for word in words]


def _match_joined(source: List[_Word], target: List[_Word]) -> None:
    """A word split by a line end or a stray space: "educa-" + "tion"."""
    waiting: Dict[str, List[_Word]] = defaultdict(list)
    for word in target:
        if not word.found:
            waiting[word.key].append(word)
    for first, second in zip(source, source[1:]):
        # The first half may be a word in its own right and so look found.
        joined = first.key + second.key
        if not (first.found and second.found) and waiting.get(joined):
            waiting[joined].pop().found = first.found = second.found = True


def _gaps(words: List[_Word]) -> List[Dict[str, Any]]:
    """Runs of unmatched words, each with a few words around it."""
    gaps: List[Dict[str, Any]] = []
    index = 0
    while index < len(words):
        if words[index].found or words[index].optional:
            index += 1
            continue
        end = index
        while end + 1 < len(words) and not (words[end + 1].found or words[end + 1].optional) and words[end + 1].page == words[index].page:
            end += 1
        gaps.append({
            "page": words[index].page or None,
            "before": _written(words[max(0, index - _CONTEXT):index]),
            "words": _written(words[index:end + 1]),
            "after": _written(words[end + 1:end + 1 + _CONTEXT]),
            "count": end + 1 - index,
        })
        index = end + 1
    return gaps


def _written(words: Iterable[_Word]) -> str:
    out: List[str] = []
    for word in words:
        if not out or out[-1] != word.text:  # "don't" is two keys, one written word
            out.append(word.text)
    return " ".join(out)


def _pages_out_of_order(pdf: Any, target: List[_Word], tables: Sequence[Any]) -> List[int]:
    """Pages where the lines of a paragraph do not follow one another in the Word file."""
    keys = [word.key for word in target if not word.key.isdigit()]
    runs_on = set(zip(keys, keys[1:]))
    skip: Dict[int, List[Any]] = defaultdict(list)
    for table in tables:
        if getattr(table, "bbox", None) is not None:
            skip[table.page_number].append(table.bbox)
    broken_pages = []
    for page in pdf:
        lines = []
        for block in page.get_text("dict")["blocks"]:
            for line in block.get("lines", []):
                words = [k for k in _keys("".join(s["text"] for s in line["spans"])) if not k.isdigit()]
                x0, y0, x1, y1 = line["bbox"]
                if len(words) < 4 or "".join(s["text"] for s in line["spans"]).rstrip(" \u00ad").endswith("-"):
                    continue
                if any(b.y0 <= (y0 + y1) / 2 <= b.y1 for b in skip[page.number + 1]):
                    continue
                lines.append((x0, y0, x1, y1, words))
        checked = broken = 0
        for x0, y0, x1, y1, words in lines:
            below = [
                other for other in lines
                if abs(other[0] - x0) < 3 and -2 <= other[1] - y1 < (y1 - y0) * 0.7 and other[2] > x0
            ]
            if len(below) == 1:
                checked += 1
                broken += (words[-1], below[0][4][0]) not in runs_on
        # A heading, a list or a page's last line may break off; a jumbled page breaks everywhere.
        if broken >= 3 and broken > checked * 0.3:
            broken_pages.append(page.number + 1)
    return broken_pages


def prove_words(
    docx_path: Union[str, Path],
    pdf_path: Optional[Union[str, Path]],
    blocks: Sequence[Any] = (),
    images: Sequence[Any] = (),
    tables: Sequence[Any] = (),
) -> Dict[str, Any]:
    """Compare the Word file with the PDF it came from. ``blocks`` and
    ``images`` are the document's own: suppressed lines (running headers, page
    numbers) and words printed inside pictures are counted as left out."""
    if pdf_path is None or not Path(pdf_path).is_file():
        return {"status": "no_pdf"}
    import fitz

    with fitz.open(str(pdf_path)) as pdf:
        source, left_out, unread = _pdf_words(pdf, blocks, images)
        pages = pdf.page_count
        if not source:
            return {"status": "scanned", "pages": pages, "unread_pages": unread}
        target = _without_typed_titles(source, _docx_words(Path(docx_path)), tables)
        out_of_order = _pages_out_of_order(pdf, target, tables)
    source = _mend_line_ends(source, target)
    # Optional words last: a bullet or the notes heading must not use up a real word.
    plain_source = [word for word in source if not word.optional]
    plain_target = [word for word in target if not word.optional]
    # Closest first, so that a leftover is reported where it was really lost.
    for by in (_by_neighbours, _by_page, _anywhere):
        _match(plain_source, plain_target, by)
    _match_joined(plain_source, plain_target)
    _match_joined(plain_target, plain_source)
    _match(source, target, _anywhere)

    missing, added = _gaps(source), _gaps(target)
    changed: List[Dict[str, Any]] = []
    for gap in list(missing):
        twin = max(
            (a for a in added if a["page"] is None or abs(a["page"] - gap["page"]) <= 1),
            key=lambda a: SequenceMatcher(None, gap["words"].casefold(), a["words"].casefold()).ratio(),
            default=None,
        )
        if twin and SequenceMatcher(None, gap["words"].casefold(), twin["words"].casefold()).ratio() >= 0.6:
            changed.append({**gap, "now": twin["words"]})
            missing.remove(gap)
            added.remove(twin)
    found = sum(word.found for word in plain_source)
    return {
        "status": "checked",
        "pages": pages,
        "unread_pages": unread,
        "out_of_order_pages": out_of_order,
        "total": len(plain_source),
        "matched": found,
        "left_out": left_out,
        "changed": changed[:MAX_SHOWN],
        "missing": missing[:MAX_SHOWN],
        "added": added[:MAX_SHOWN],
        "added_total": sum(not (word.found or word.optional) for word in target),
        "places": len(changed) + len(missing) + len(added),
    }
