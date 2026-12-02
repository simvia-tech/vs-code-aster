# Configuration

All settings live under `vs-code-aster.*`. Open them with `File > Preferences > Settings` (`Ctrl+,` / `Cmd+,`) and search for `VS Code Aster`, or click a setting in the **Settings** group of the [code_aster sidebar](./sidebar.md#settings).

The ones you are most likely to change:

- `vs-code-aster.pythonExecutablePath`: the Python that runs the language server and the formatter. Left at `python3`, the extension finds a Python 3.10 or later by itself (see [Installation](./installation.md#how-the-interpreter-is-chosen)).
- `vs-code-aster.aliasForRun`: the command the **Run** button calls with the `.export` file. Any value that does not start with `cave` is treated as a native install.
- `vs-code-aster.asterCatalogPath`: the `code_aster` package of a local install (the folder that contains `Cata/`), to read its catalog instead of the cave image or the bundled one. A path without `Cata/` is ignored.
- `vs-code-aster.medFileExtensions`: extensions opened in the mesh viewer. The list is kept in sync with `files.associations`.

## Settings the extension writes for you

Some actions save a setting in your **user** settings:

| Action | Setting |
| --- | --- |
| Locate code_aster install (native, without cave) | `aliasForRun`, `asterCatalogPath` |
| Open as MED mesh, or adding a MED extension | `medFileExtensions`, and `files.associations` |
| Auto comments checkbox of the export form | `exportAutoComments` |
| Viewer settings popup | `viewer.*` |

The extension also turns off word-based suggestions for the `comm` language (`editor.wordBasedSuggestions`), so completions come only from the catalog.

## All settings

<!-- settings -->

The settings are declared in [`package.json`](../package.json) (`contributes.configuration`). The documentation website lists them all with their defaults.
