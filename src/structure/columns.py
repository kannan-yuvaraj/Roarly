"""Newspaper-style columns: find them, and put interleaved ones back in order.

Two PDFs can look identical and store their text differently: one column
after the other, or line by line straight across the page. PyMuPDF returns
the stored order, so the second kind is read across both columns, half a
sentence from each. This module is the one place that knows about columns:

- ``reading_order_lines`` (text extraction and structure detection) repairs a
  page only when the line-by-line pattern is unmistakable, around any table;
- ``column_starts`` (validation) stops a correctly read page from being
  reported as an anomaly just because column two starts back at the top.

Deliberately conservative: anything short of that pattern - tables, ragged
short cells, right-to-left scripts - is left exactly as stored.
"""
from __future__ import annotations

import unicodedata
from dataclasses import dataclass
from statistics import median
from typing import Any, Dict, FrozenSet, List, Optional, Sequence, Set, Tuple

Box = Tuple[float, float, float, float]

_MIN_LINES = 6            # per column; fewer is a caption, a form, or chance
_MIN_GUTTER_PT = 7.0
_MIN_COLUMN_SHARE = 0.15  # of the page width
_FULL_LINE_SHARE = 0.75   # of the column's own width: prose fills its lines, table cells do not
_MIN_FULL_LINES = 0.6
_MIN_INTERLEAVED = 0.5    # switches back to an earlier column, per line of the shortest column


@dataclass(frozen=True)
class Columns:
    column_of: List[Optional[int]]  # per line: 0, 1, ... or None for a line that spans or sits outside
    band_of: List[int]              # lines between two spanning lines share a band


def find_columns(boxes: Sequence[Box], page_width: float, tabled: FrozenSet[int] = frozenset()) -> Optional[Columns]:
    """The columns these lines (in stored order) are laid out in, or None.
    ``tabled`` lines belong to a table: they stay together, outside any column."""
    if len(boxes) < 2 * _MIN_LINES or page_width <= 0:
        return None
    spans = _column_spans([b for i, b in enumerate(boxes) if i not in tabled], page_width)
    if len(spans) < 2:
        return None

    column_of: List[Optional[int]] = [
        None if i in tabled else next((n for n, (left, right) in enumerate(spans) if x0 >= left - 1 and x1 <= right + 1), None)
        for i, (x0, _, x1, _) in enumerate(boxes)
    ]
    members = [[b for b, c in zip(boxes, column_of) if c == n] for n in range(len(spans))]
    if any(
        len(lines) < _MIN_LINES or median(b[2] - b[0] for b in lines) < page_width * _MIN_COLUMN_SHARE
        for lines in members
    ):
        return None
    # Side by side, not one below the other.
    tops, bottoms = [min(b[1] for b in m) for m in members], [max(b[3] for b in m) for m in members]
    if min(bottoms) - max(tops) < 0.5 * min(b - t for t, b in zip(tops, bottoms)):
        return None

    dividers = [(b[1] + b[3]) / 2 for b, c in zip(boxes, column_of) if c is None] + _empty_strips(boxes)
    band_of = [sum(d < (b[1] + b[3]) / 2 for d in dividers) for b in boxes]
    return Columns(column_of, band_of)


def _empty_strips(boxes: Sequence[Box]) -> List[float]:
    """Heights where no column has text for several lines: a picture across the
    page, say. What is printed below it does not belong to the column above."""
    wide = 3 * median(b[3] - b[1] for b in boxes)
    strips, reached = [], None
    for _, top, _, bottom in sorted(boxes, key=lambda b: b[1]):
        if reached is not None and top - reached > wide:
            strips.append((top + reached) / 2)
        reached = bottom if reached is None else max(reached, bottom)
    return strips


def _column_spans(boxes: Sequence[Box], page_width: float) -> List[Tuple[float, float]]:
    """Horizontal ranges separated by a near-empty vertical strip."""
    cover = [0] * (int(page_width) + 2)
    for x0, _, x1, _ in boxes:
        for x in range(max(0, int(x0)), min(len(cover), int(x1) + 1)):
            cover[x] += 1
    # A title or a page number may cross the gutter; body lines may not.
    floor = max(cover) * 0.15
    spans: List[Tuple[float, float]] = []
    start: Optional[int] = None
    for x, count in enumerate(cover + [0]):
        if count > floor and start is None:
            start = x
        elif count <= floor and start is not None:
            spans.append((start, x))
            start = None
    merged: List[Tuple[float, float]] = []
    for span in spans:
        if merged and span[0] - merged[-1][1] < _MIN_GUTTER_PT:
            merged[-1] = (merged[-1][0], span[1])
        else:
            merged.append(span)
    # Ragged ends and indents trim below the floor: widen each span to the
    # middle of the gutter on either side.
    edges = [0.0] + [(a[1] + b[0]) / 2 for a, b in zip(merged, merged[1:])] + [float(page_width)]
    return list(zip(edges, edges[1:])) if len(merged) > 1 else merged


def _returns(columns: Columns) -> int:
    """How often the stored order goes back to an earlier column of the same band."""
    placed = [(b, c) for b, c in zip(columns.band_of, columns.column_of) if c is not None]
    return sum(b == nb and nc < c for (b, c), (nb, nc) in zip(placed, placed[1:]))


def reading_order(
    boxes: Sequence[Box], page_width: float, tabled: FrozenSet[int] = frozenset()
) -> Optional[List[int]]:
    """Corrected order as indexes into ``boxes``, or None to leave the page alone.

    shortcut: only line-by-line interleaving is repaired. Paragraph-by-paragraph
    interleaving looks the same as a two-column table, so it stays a PAGE_003
    warning; repair it when tables are detected before text is extracted.
    """
    columns = find_columns(boxes, page_width, tabled)
    if columns is None:
        return None
    members: Dict[int, List[Box]] = {}
    for box, column in zip(boxes, columns.column_of):
        if column is not None:
            members.setdefault(column, []).append(box)
    shortest = min(len(lines) for lines in members.values())
    if _returns(columns) < shortest * _MIN_INTERLEAVED:
        return None
    for lines in members.values():
        widths = sorted(b[2] - b[0] for b in lines)
        full = widths[int(len(widths) * 0.9)] * _FULL_LINE_SHARE
        if sum(w >= full for w in widths) < len(widths) * _MIN_FULL_LINES:
            return None
    # Stable: inside a column the stored order is already right. A spanning
    # line closes its own band, so it follows the columns above it.
    middle = [(b[1] + b[3]) / 2 for b in boxes]
    order = sorted(
        range(len(boxes)),
        key=lambda i: (
            columns.band_of[i],
            len(members) if columns.column_of[i] is None else columns.column_of[i],
            middle[i] if columns.column_of[i] is None else 0,
        ),
    )
    return order


def column_starts(boxes: Sequence[Box], page_width: Optional[float]) -> Set[int]:
    """Indexes of lines that open the next column of a page that is already in order."""
    columns = find_columns(boxes, page_width or 0)
    if columns is None:
        return set()
    starts: Dict[int, Set[int]] = {}
    returns: Dict[int, int] = {}
    previous: Optional[Tuple[int, int]] = None
    for index, (band, column) in enumerate(zip(columns.band_of, columns.column_of)):
        if column is None:
            continue
        if previous and previous[0] == band and column > previous[1]:
            starts.setdefault(band, set()).add(index)
        elif previous and previous[0] == band and column < previous[1]:
            returns[band] = returns.get(band, 0) + 1
        previous = (band, column)
    # Judged stretch by stretch, so a table's rows do not discredit the columns
    # above it. One return is a page number stored last, not a mixed-up page.
    return {index for band, found in starts.items() if returns.get(band, 0) <= 1 for index in found}


def reading_order_lines(page: Any) -> Optional[List[Tuple[int, dict]]]:
    """``(block_index, line)`` pairs of a PyMuPDF page in repaired order, or
    None when the stored order stands."""
    pairs = [
        (index, line)
        for index, block in enumerate(page.get_text("dict").get("blocks", []))
        for line in block.get("lines", [])
        if line_text(line).strip()
    ]
    lines = [line for _, line in pairs]
    boxes = [line["bbox"] for line in lines]
    if not _crosses_the_page(boxes) or _right_to_left(pairs):
        return None  # the ordinary page, before anything slow is asked
    tabled = _in_tables(page, boxes)
    order = reading_order(boxes, page.rect.width, tabled)
    if order is None:
        return None
    columns = find_columns(boxes, page.rect.width, tabled)
    # The stored blocks are fragments of both columns. One block per column
    # and band lets the paragraph grouper judge breaks by the gaps alone.
    return [
        (columns.band_of[i] * 100 + (99 if columns.column_of[i] is None else columns.column_of[i]), lines[i])
        for i in order
    ]


def line_text(line: dict) -> str:
    return "".join(span.get("text", "") for span in line.get("spans", []))


def _right_to_left(pairs: Sequence[Tuple[int, dict]]) -> bool:
    letters = [
        unicodedata.bidirectional(ch)
        for _, line in pairs[:40] for span in line["spans"] for ch in span["text"] if ch.isalpha()
    ]
    return sum(kind in ("R", "AL") for kind in letters) * 2 > len(letters)


def _crosses_the_page(boxes: Sequence[Box]) -> bool:
    """Is a line often followed by one beside it, rather than below it?"""
    beside = sum(b[0] > a[2] and abs(b[1] - a[1]) < 3 for a, b in zip(boxes, boxes[1:]))
    return beside >= _MIN_LINES


def _in_tables(page: Any, boxes: Sequence[Box]) -> FrozenSet[int]:
    tables = [t.bbox for t in page.find_tables().tables if t.row_count > 1 and t.col_count > 1]
    return frozenset(
        i for i, (x0, y0, x1, y1) in enumerate(boxes)
        if any(t[0] <= (x0 + x1) / 2 <= t[2] and t[1] <= (y0 + y1) / 2 <= t[3] for t in tables)
    )
