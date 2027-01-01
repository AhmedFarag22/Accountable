"""Business areas sit side by side, so what they share can't be inside one of them."""

import ast
from pathlib import Path

import pytest

BACKEND = Path(__file__).parents[1]
AREAS = ("crm", "products", "company")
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


@pytest.mark.parametrize("area", AREAS)
def test_nothing_outside_an_area_needs_it_except_what_puts_the_app_together(area):
    """So the areas never import each other either."""
    importers = set()
    for path in BACKEND.rglob("*.py"):
        place = path.relative_to(BACKEND)
        if place.parts[0] in (area, "tests"):
            continue
        if any(f"{name}.".startswith(f"backend.{area}.") for name in _imported(path)):
            importers.add(place.as_posix())
    assert importers == KNOW_EVERY_AREA
