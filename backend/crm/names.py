import unicodedata


def comparable(name: str) -> str:
    """The same whatever the case and however accents are stored. NFC keeps É whole, so "cafe" doesn't match "Café"."""
    return unicodedata.normalize("NFC", unicodedata.normalize("NFD", name).casefold())
