# Troubleshooting

## Where to look

The extension logs to three output channels (**View > Output**, then pick one in the list):

- **code_aster: Language Server**: start and restart of the language server, with the Python interpreter it uses ("Python executable: …").
- **code_aster: Catalog**: which catalog was chosen and why, catalog extraction from Docker images.
- **code_aster: Formatter**: `.comm` formatting runs and errors.

Runs go to the `code-aster runner` terminal and to the [run logs](./running.md#run-logs).

## Completion, hover or diagnostics stopped working

Run **Restart the LSP server for code_aster** from the Command Palette (or **Restart language server** in the sidebar). If the server cannot start, an "Error starting code_aster language server" message gives the reason. Check in the **code_aster: Language Server** channel that the interpreter is the one you expect.

## Missing Python packages

Run **Run code_aster setup checks**, or look at the **Setup** group of the [sidebar](./sidebar.md#setup). It lists what is missing and offers to install it. See [Installation](./installation.md#2-guided-setup).

If the installation fails, the message offers **Retry**. On systems where pip refuses to install packages ("externally managed environment"), the setup retries with `--user`; you can also create your own virtual environment.

## Formatting does nothing

"ruff is not available for formatting" means `ruff` is missing from the interpreter of `pythonExecutablePath`: run the setup checks to install it, or `pip install ruff` in that environment. Other errors read "Formatter failed: …", with the detail in the **code_aster: Formatter** channel.

## Completions do not match my code_aster version

Run **Show code_aster catalog info** to see the catalog in use and why it was chosen. With cave, select the version from the status bar chip. With a native install, set `vs-code-aster.asterCatalogPath` or run **Locate code_aster install (native, without cave)**. **Clear cache & restart LSP** in the catalog info dialog removes the extracted catalogs. See [code_aster versions](./versions.md).

## A file is not recognised as a command file

Only `.comm`, `.com` and `.com0` to `.com9` are command files by default. For another extension, map it to `code_aster (comm)` in VS Code's `files.associations` setting.

## The mesh viewer does not open

- `medcoupling` needs Python 3.10 to 3.13. On Python 3.14+ the viewer shows a message saying so: point `vs-code-aster.pythonExecutablePath` to an older interpreter.
- A MED file that is still being written, or is corrupt, shows "could not be read" instead of a mesh. Open it again once the run is over.
- From a `.comm`, the viewer needs a `.export` that declares a MED input (`F mmed … D`). See [Mesh viewer](./mesh-viewer.md#opening-it).

## Run diagnostics do not appear

The Problems panel is filled from the run log. Check that the run started from the **Run with code_aster** button (not a terminal of your own), and that the log exists in `.vs-code-aster/run_logs/` next to the `.export`.

## WSL and remote sessions

With WSL, SSH or containers, the extension runs on the remote side: Python, Docker and cave must be installed there, and `pythonExecutablePath` must be a path that exists there. Set it in the **Remote** tab of the Settings editor (the sidebar's settings items open the Settings editor on the setting, choose the Remote tab yourself).

## Still stuck?

Open an issue on [GitHub](https://github.com/simvia-tech/vs-code-aster/issues) with the version of the extension, your system, and the content of the code_aster output channels.
