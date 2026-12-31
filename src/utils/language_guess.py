"""Which language a document is probably in, as a suggestion for a person to confirm.

Never written into the document by itself: a wrong language makes a screen
reader mispronounce every word.
"""

import re
from collections import Counter
from typing import Optional

# Alphabets that (nearly) name their language by themselves.
_SCRIPTS = {
    "bn": "\u0980-\u09ff", "pa": "\u0a00-\u0a7f", "gu": "\u0a80-\u0aff", "ta": "\u0b80-\u0bff",
    "te": "\u0c00-\u0c7f", "kn": "\u0c80-\u0cff", "ml": "\u0d00-\u0d7f", "ko": "\uac00-\ud7af",
    "ja": "\u3040-\u30ff", "hi": "\u0900-\u097f", "ar": "\u0600-\u06ff", "ru": "\u0400-\u04ff", "zh": "\u4e00-\u9fff",
}
# The commonest small words of the languages that share the Latin alphabet.
_SMALL_WORDS = {
    "en": "the of and to in is that for with are was be this from which have not",
    "fr": "le la les des et une est dans que pour qui sur pas au avec sont du",
    "de": "der die das und ist nicht mit den von ein eine auf für dem sich auch",
    "es": "el los las y una es que por con para del se como más su al en",
    "it": "il che di è una per con non sono della gli dei nel alla più si",
    "pt": "os uma é que não com para do da em dos por mais ao das são",
    "nl": "de het een van en is dat niet met zijn voor op te aan ook wordt",
    "pl": "i w nie na się z do jest że to jak przez dla oraz są od",
    "tr": "ve bir bu için ile olarak da de çok daha olan gibi ne var kadar en",
    "cy": "y yr yn ac i ar o mae wedi eu gan bod ei am sydd oedd",
}
_MIN_WORDS = 30


def guess_language(text: str) -> Optional[str]:
    """A two-letter code, or None when the text does not make it plain."""
    letters = sum(ch.isalpha() for ch in text)
    for code, letters_of in _SCRIPTS.items():
        if letters and len(re.findall(f"[{letters_of}]", text)) > (0.1 if code == "ja" else 0.4) * letters:
            # Marathi shares Hindi's alphabet, and Urdu most of Arabic's.
            if code == "hi" and len(re.findall(r"आहे|आणि", text)) > len(re.findall(r"है|और", text)):
                return "mr"
            if code == "ar" and len(re.findall("[ٹڈڑےں]", text)) > 0.01 * letters:
                return "ur"
            return code
    words = Counter(re.findall(r"[^\W\d_]+", text.lower()))
    total = sum(words.values())
    if total < _MIN_WORDS:
        return None
    scores = sorted(
        ((sum(words[w] for w in small.split()) / total, code) for code, small in _SMALL_WORDS.items()), reverse=True
    )
    (best, code), (second, _) = scores[0], scores[1]
    return code if best > 0.1 and best > 1.5 * second else None
