"""Business areas sit beside crm/, so what they share can't be inside it."""

import ast
from pathlib import Path

BACKEND = Path(__file__).parents[1]
# These put the app together, so they know every area.
KNOW_EVERY_AREA = {"main.py", "startup.py"}


def _imported(path: Path) -> set[str]:
    names = set()
    for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
        if isinstance(node, ast.Import):
            names |= {alias.name for alias in node.names}
        elif isinstance(node, ast.ImportFrom):
            names |= {f"{node.module}.{alias.name}" for alias in node.names}
    return names


def test_nothing_outside_crm_needs_it_except_what_puts_the_app_together():
    importers = set()
    for path in BACKEND.rglob("*.py"):
        place = path.relative_to(BACKEND)
        if place.parts[0] in ("crm", "tests"):
            continue
        if any(f"{name}.".startswith("backend.crm.") for name in _imported(path)):
            importers.add(place.as_posix())
    assert importers == KNOW_EVERY_AREA
