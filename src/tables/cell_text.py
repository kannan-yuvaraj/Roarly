"""Cell text as the page prints it.

PyMuPDF's Table.extract() orders characters by x position. A ligature ("fi")
is stored as two characters at the same x, so the second one can land after
the next letter: "Unverifiable" came out as "Unverifaible" (found by
src/validation/word_proof.py on a real paper). The page's own words are the
reference: a cell word that is not on the page but is an anagram of one that
is, becomes that word.
"""
from __future__ import annotations

import re
from typing import Any, List, Optional


def extract_rows(table: Any) -> List[List[Optional[str]]]:
    rows = table.extract()
    page = getattr(table, "page", None)
    if page is None:
        return rows
    on_page = {entry[4] for entry in page.get_text("words")}
    by_letters = {"".join(sorted(word)): word for word in on_page if len(word) > 3}

    def repaired(match: "re.Match[str]") -> str:
        word = match.group()
        return word if word in on_page else by_letters.get("".join(sorted(word)), word)

    return [[cell and re.sub(r"\S+", repaired, cell) for cell in row] for row in rows]
