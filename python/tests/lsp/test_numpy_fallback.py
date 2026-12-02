"""The language server must start on an interpreter without numpy.

Each check runs in a subprocess where ``import numpy`` fails, as on a fresh Python,
so the numpy already imported by the test session does not hide a regression.
"""

import json
import subprocess
import sys
import textwrap

import pytest
from lsp.numpy_fallback import _module

NO_NUMPY = """
import sys
sys.modules["numpy"] = None  # makes `import numpy` raise ImportError
"""


def _run(repo_root, code: str) -> subprocess.CompletedProcess:
    paths = [
        repo_root / "python",
        repo_root / "python" / "lsp",
        repo_root / "python" / "asterstudy" / "code_aster_version",
        repo_root / "python" / "bundled" / "libs",
    ]
    prelude = NO_NUMPY + "".join(f"sys.path.insert(0, {str(p)!r})\n" for p in paths)
    return subprocess.run(
        [sys.executable, "-c", prelude + textwrap.dedent(code)],
        capture_output=True,
        text=True,
        timeout=120,
    )


def test_stand_in_is_registered_without_numpy(repo_root):
    r = _run(
        repo_root,
        """
        from lsp.numpy_fallback import ensure_numpy
        assert ensure_numpy() is False
        import numpy
        assert numpy.__vs_code_aster_fallback__
        assert not isinstance(3, numpy.int64) and not isinstance([1], numpy.ndarray)
        """,
    )
    assert r.returncode == 0, r.stderr


def test_catalog_without_numpy_matches_catalog_with_numpy(repo_root, cata):
    """Same commands and keywords as with the real numpy (the cata fixture)."""
    r = _run(
        repo_root,
        """
        import json
        from lsp.numpy_fallback import ensure_numpy
        assert ensure_numpy() is False
        from asterstudy.datamodel.catalogs import CATA
        out = {name: sorted(p["name"] for p in CATA.parse_command(CATA.get_command_obj(name))["params"])
               for name in ("MECA_STATIQUE", "AFFE_CARA_ELEM", "DEFI_MATERIAU", "IMPR_RESU")}
        out["_commands"] = sorted(c["name"] for c in CATA.get_commands())
        print(json.dumps(out))
        """,
    )
    assert r.returncode == 0, r.stderr
    without = json.loads(r.stdout.strip().splitlines()[-1])
    assert without["_commands"] == sorted(c["name"] for c in cata.get_commands())
    for name in ("MECA_STATIQUE", "AFFE_CARA_ELEM", "DEFI_MATERIAU", "IMPR_RESU"):
        params = cata.parse_command(cata.get_command_obj(name))["params"]
        assert without[name] == sorted(p["name"] for p in params), name


def test_real_numpy_is_kept_when_installed():
    pytest.importorskip("numpy")
    from lsp.numpy_fallback import ensure_numpy

    assert ensure_numpy() is True
    import numpy

    assert not getattr(numpy, "__vs_code_aster_fallback__", False)


def test_placeholders_are_stable_types():
    numpy = _module()
    assert numpy.float64 is numpy.float64
    assert isinstance(numpy.ndarray, type)
    with pytest.raises(TypeError):
        numpy.array([1, 2])
    with pytest.raises(AttributeError):
        numpy.__file__  # noqa: B018
