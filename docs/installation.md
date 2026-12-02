# Installation

VS Code Aster has three parts to set up: the extension, the Python packages of its language server, and (to run studies) a way to launch code_aster. A guided setup handles the last two.

## 1. Install the extension

### From the Marketplace

1. Open the Extensions view (`Ctrl+Shift+X` / `Cmd+Shift+X`).
2. Search for `VS Code Aster`.
3. Click **Install**.

Or from a terminal:

```bash
code --install-extension simvia.vs-code-aster
```

### From a .vsix file

For an offline machine, download `vs-code-aster-<version>.vsix` from the [releases page](https://github.com/simvia-tech/vs-code-aster/releases), then run **Extensions: Install from VSIX...** from the Command Palette and pick the file.

> WSL users: copy the `.vsix` into the WSL file system first, for example `cp /mnt/c/Users/<you>/Downloads/vs-code-aster-<version>.vsix ~/`.

## 2. Guided setup

The first time in a session that you open a `.comm` or `.export` file, the extension checks what is missing and asks about each item in turn, in this order:

1. **Python packages** of the language server (`numpy`, `pygls==1.3.1`, `medcoupling`). **Install** creates a private virtual environment in the extension's storage folder (`<globalStorage>/.venv`), installs the packages there and sets `vs-code-aster.pythonExecutablePath` to it in your user settings. Your own Python environments are not touched.
2. **ruff**, the `.comm` formatter. Asked only when `vs-code-aster.formatter` is `ruff`. Optional.
3. **Docker**. **Install Docker** opens the Docker installation guide. **I have code_aster** runs **Locate code_aster install (native, without cave)** instead (see [Using an existing install](#using-an-existing-code_aster-install)).
4. **cave**. On Linux and macOS, **Install** opens a terminal named `cave install` that runs the cave install script (it uses `sudo`), and **Show me the command** prints it instead. On Windows, **Open install instructions** opens the cave page.
5. **A code_aster version**. **Install version…** opens the version picker (see [code_aster versions](./versions.md)).

Each question also offers **Not now** (ask again next session) and **Don't ask again** (remembered). When the run alias is not cave (a native install), the chain stops after ruff, since Docker, cave and images are not needed.

To run the checks again at any time, use **Run code_aster setup checks** from the Command Palette. The **Setup** group of the [code_aster sidebar](./sidebar.md) shows the same checks permanently.

### Python version

The language server and the mesh viewer need Python **3.10 to 3.13**. `medcoupling` has no wheel for Python 3.14+ yet: on 3.14 the setup skips it with a warning, the language server works, but the mesh viewer and the group lists of the study generator are unavailable.

### Using your own Python environment

```bash
python3 -m venv ~/aster-env
source ~/aster-env/bin/activate
pip install numpy pygls==1.3.1 medcoupling
```

Set `vs-code-aster.pythonExecutablePath` to that interpreter (for example `/home/<you>/aster-env/bin/python`) and reload the window.

How the interpreter is chosen: if `pythonExecutablePath` is anything other than the default `python3`, it is used as is. Otherwise the extension's private environment is used when it exists, and `python3` from your `PATH` as a last resort.

> The mesh conversion and the mesh group reader of the study generator use `pythonExecutablePath` exactly as written. If you rely on the private environment, let the guided setup write the setting for you.

## 3. Running code_aster

The **Run** button executes `<aliasForRun> <file>.export`. Pick one of these setups.

### With cave (default)

[cave](https://github.com/simvia-tech/cave) runs code_aster from Docker images and switches between versions. With Docker and cave installed, install a version from the status bar chip or the sidebar's **Versions** group. The language server then reads the command catalog of that version, so completions and checks match what you run. See [code_aster versions](./versions.md).

### Using an existing code_aster install

If code_aster is already installed (native Linux build, Windows installer, cluster module), run **Locate code_aster install (native, without cave)** from the Command Palette and pick the installation folder. The installation root, its `lib/aster` folder or the `code_aster` package itself are all accepted. Two settings are written to your user settings:

- `vs-code-aster.aliasForRun`: the launcher, `<install>/bin/run_aster` (quoted when the path contains spaces).
- `vs-code-aster.asterCatalogPath`: the `code_aster` Python package of the install, the folder that contains `Cata/` (typically `<install>/lib/aster/code_aster`).

The language server restarts and reads the catalog of your install. With the Windows installer (default location `%LOCALAPPDATA%\code_aster`), the values are `<install>\bin\run_aster.bat` and `<install>\codeaster-dist\lib\aster\code_aster`.

You can also set both by hand. Any run alias that does not start with `cave` counts as a native install: the Docker, cave and image checks then show as "not needed".

### Without either

Editing still works: a bundled code_aster **16.7** catalog is used, and the status bar chip shows it with a warning.

## Video tutorials

- [Installing VS Code Aster on Linux](https://www.youtube.com/watch?v=hfgOAKXF4d8)
- [Installing and configuring VS Code Aster on Windows (native code_aster)](https://www.youtube.com/watch?v=-Nmcb2MnmHU)
