"""Fuzzy suggestions behind the quick fixes (lsp/managers/diagnostics_manager.py)."""

from managers.diagnostics_manager import closest_first, nearest


def test_value_quick_fixes_start_with_the_closest_allowed_value():
    allowed = ["ASTER", "GIBI", "GMSH", "IDEAS", "MED"]
    assert closest_first('"MDE"', allowed)[0] == "MED"
    assert closest_first("'gmhs'", allowed)[0] == "GMSH"
    # Every allowed value stays available, as strings.
    assert sorted(closest_first("X", [1, 2])) == ["1", "2"]


def test_nearest_names():
    assert nearest("DEFI_FONCTON", ["DEFI_FONCTION", "IMPR_RESU"])[0] == "DEFI_FONCTION"
    assert nearest("ZZZZ", ["DEFI_FONCTION"]) == []
