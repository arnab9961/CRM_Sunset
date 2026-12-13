"""SMS text helpers: character/segment counting and placeholder rendering.

Counting rules (the frontend uses the same ones):

* GSM-7 text: 160 characters in one SMS, 153 per part when split. Characters from the
  GSM extension table (``^ { } \\ [ ~ ] | €`` and form feed) count as two.
* Anything else (Bangla, emoji, curly quotes ...) is sent as Unicode: 70 characters in one
  SMS, 67 per part when split.
"""

import re
from typing import Any

GSM_BASIC = (
    "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?"
    "¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà"
)
GSM_EXTENDED = "^{}\\[~]|€\f"

_PLACEHOLDER = re.compile(r"\{([a-z_]+)\}")


def sms_segments(text: str) -> dict[str, Any]:
    """Character count, encoding and number of SMS parts for ``text``."""
    gsm = all(char in GSM_BASIC or char in GSM_EXTENDED for char in text)
    if gsm:
        length = sum(2 if char in GSM_EXTENDED else 1 for char in text)
        single, multi = 160, 153
    else:
        # Unicode counts UTF-16 code units, so an emoji is two.
        length = len(text.encode("utf-16-le")) // 2
        single, multi = 70, 67
    if length == 0:
        parts = 0
    elif length <= single:
        parts = 1
    else:
        parts = -(-length // multi)
    return {
        "characters": length,
        "encoding": "GSM" if gsm else "Unicode",
        "segments": parts,
        "per_segment": single if parts <= 1 else multi,
    }


def render_template(body: str, values: dict[str, str | None]) -> str:
    """Replace ``{placeholder}`` tokens. Unknown tokens are left as they are."""

    def replace(match: re.Match) -> str:
        key = match.group(1)
        if key in values and values[key] is not None:
            return str(values[key])
        return match.group(0)

    return _PLACEHOLDER.sub(replace, body)


def unknown_placeholders(body: str, known: set[str]) -> list[str]:
    return sorted({token for token in _PLACEHOLDER.findall(body) if token not in known})
