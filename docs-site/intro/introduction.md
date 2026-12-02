---
title: VS Code Aster documentation
---

**VS Code Aster** brings [code_aster](https://www.code-aster.org/) into Visual Studio Code: a language server for `.comm` command files, a form editor for `.export` files, a 3D viewer for `.med` meshes, and one-click runs with errors reported in the Problems panel.

## Where to start

- **New here?** Follow [Installation](/installation): the language features only need a Python 3.10 or later, which the extension finds by itself.
- **Writing a study?** See [Editing .comm files](/comm-files), [Editing .export files](/export-files), or let the [study generator](/study-generator) write a first version.
- **Ready to run?** [Validate the study](/validation), then [run it](/running).
- **Looking at a mesh?** The [mesh viewer](/mesh-viewer) shows every named group of a `.med` file.
- **Looking something up?** See [Configuration](/configuration) and [Commands and files](/reference).
- **Something broke?** [Troubleshooting](/troubleshooting) lists the usual fixes.

## Install in one minute

In VS Code, install [VS Code Aster from the Marketplace](https://marketplace.visualstudio.com/items?itemName=simvia.vs-code-aster), or run:

```bash
code --install-extension simvia.vs-code-aster
```

Then open a `.comm` or `.export` file: completion and diagnostics start right away, on any Python 3.10 or later found on your machine.
