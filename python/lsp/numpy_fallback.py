"""Stand-in for numpy when the interpreter has none.

The code_aster catalog imports numpy only to list the types a keyword accepts
(``numpy.int32``, ``numpy.float64``, ``numpy.ndarray``...). The language server never
computes with it, so these names only need to exist. With this module, the server
runs on any Python without installing numpy, which has compiled wheels per platform
and Python version.
"""

import sys
import types


class _Placeholder:
    """A type nothing is an instance of: isinstance checks against it are simply False."""

    def __init__(self, *args, **kwargs):
        raise TypeError("numpy is not installed: the language server only knows its type names")


def _module() -> types.ModuleType:
    module = types.ModuleType("numpy")
    setattr(module, "__vs_code_aster_fallback__", True)
    placeholders: dict[str, type] = {}

    def __getattr__(name: str) -> type:
        # Any public name, so catalogs of other code_aster versions import as well.
        if name.startswith("__"):
            raise AttributeError(name)
        if name not in placeholders:
            placeholders[name] = type(name, (_Placeholder,), {"__module__": "numpy"})
        return placeholders[name]

    setattr(module, "__getattr__", __getattr__)  # PEP 562: called for names not found
    return module


def ensure_numpy() -> bool:
    """Import numpy, or register the stand-in. Returns True when the real numpy is used."""
    try:
        import numpy  # noqa: F401
    except ImportError:
        sys.modules["numpy"] = _module()
        return False
    return True
