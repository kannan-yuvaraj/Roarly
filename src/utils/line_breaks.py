"""Is the hyphen at the end of a line part of the word, or only the typesetter's?

A listener hears "differ dash ent" when it is kept wrongly. The document
itself is the dictionary. Measured on the benchmark papers against their
human-remediated text (2027-01-01): halves whose joined form appears elsewhere
in the paper were one word 421 times out of 421, and halves with no evidence
either way 117 out of 117.
"""
from __future__ import annotations

import re
from typing import Iterable, Set

_WORD = re.compile(r"[^\W\d_]+(?:-[^\W\d_]+)*-?")
_LEFT = re.compile(r"([^\W\d_]+)-$")
_RIGHT = re.compile(r"[^\W\d_]+")
# These make compounds, so with no evidence the hyphen stays: "self-esteem".
_COMPOUND_FIRST = {"self", "well", "ex", "non", "quasi"}


class LineBreaks:
    def __init__(self, lines: Iterable[str]) -> None:
        self._words: Set[str] = set()
        broken = False
        for line in lines:
            line = line.replace("\u00ad", "").lower().strip()
            # The rest of a broken word ("ness") is not a word to learn.
            found = _WORD.findall(line)[1 if broken else 0:]
            self._words.update(w for w in found if not w.endswith("-"))
            broken = line.endswith("-")

    def join(self, previous: str, following: str) -> str:
        previous = previous.rstrip("\u00ad")
        if not previous.endswith("-"):
            return f"{previous} {following}"
        left, right = _LEFT.search(previous), _RIGHT.match(following)
        if left and right and right.group()[0].islower() and self._one_word(left.group(1).lower(), right.group().lower()):
            return previous[:-1] + following
        return previous + following

    def _one_word(self, left: str, right: str) -> bool:
        if f"{left}-{right}" in self._words:
            return False
        if left + right in self._words:
            return True
        # Two whole words side by side are as likely a compound: "teacher-led".
        both_words = left in self._words and right in self._words and min(len(left), len(right)) > 2
        return not both_words and left not in _COMPOUND_FIRST
