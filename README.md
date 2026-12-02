<p align="center"><img src="https://raw.githubusercontent.com/simvia-tech/vs-code-aster/main/media/images/simvia.png" alt="Simvia Logo" width="50%" /></p>

<p align="center">
  <a href="/"><img src="https://img.shields.io/badge/version-1.15.1-blue" alt="Version" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-GPL%203.0-green" alt="License" /></a>
  <a href="https://github.com/simvia-tech/vs-code-aster/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/simvia-tech/vs-code-aster/ci.yml?branch=main&label=CI" alt="CI Status" /></a>
  <a href="https://github.com/simvia-tech/vs-code-aster/issues"><img src="https://img.shields.io/github/issues/simvia-tech/vs-code-aster?label=issues" alt="GitHub issues" /></a>
  <a href="https://marketplace.visualstudio.com/items?itemName=simvia.vs-code-aster"><img src="https://vsmarketplacebadges.dev/installs-short/simvia.vs-code-aster.svg?label=installs&style=flat" alt="VS Marketplace installs" /></a>
</p>

# VS Code Aster

**VS Code Aster** brings [code_aster](https://www.code-aster.org) into Visual Studio Code.

**[Website](https://simvia-tech.github.io/vs-code-aster/) · [Documentation](https://simvia-tech.github.io/vs-code-aster/docs/) · [Changelog](./CHANGELOG.md)**

![VS Code Aster demo](https://raw.githubusercontent.com/simvia-tech/vs-code-aster/main/media/images/vscode_aster.gif)

## Features

- **`.comm` language server**: completion, hover documentation, signature help, live diagnostics with quick fixes and formatting, read from the catalog of the code_aster version you run.
- **`.export` form editor**: create and edit `.export` files in a form that checks units, file types and directions.
- **Runs from the editor**: one click launches the study, and code_aster alarms and errors land in the Problems panel on the right `.comm` line.
- **3D mesh viewer**: open any `.med` file and explore its volume, face, edge and node groups.
- **Study generator** (beta): a runnable `.comm` and `.export` from a mesh and a scenario (static, nonlinear, modal).
- **Study validation**: catch undefined concepts and inconsistent file units before running.
- **code_aster sidebar**: setup checks, quick actions, a command browser and version management.

## Getting started

1. Install [VS Code Aster from the Marketplace](https://marketplace.visualstudio.com/items?itemName=simvia.vs-code-aster), or run `code --install-extension simvia.vs-code-aster`.
2. Open a `.comm` or `.export` file. The language features run on any Python 3.10 or later, with nothing to install; the extension finds it by itself.
3. To run studies, use [cave](https://github.com/simvia-tech/cave) (code_aster in Docker) or run **Locate code_aster install** to use an existing installation.

The [installation guide](https://simvia-tech.github.io/vs-code-aster/docs/installation) covers `.vsix` installs, WSL, Windows and custom Python environments.

## Video tutorials

- [Installing VS Code Aster on Linux](https://www.youtube.com/watch?v=hfgOAKXF4d8)
- [Installing and configuring VS Code Aster on Windows (native code_aster)](https://www.youtube.com/watch?v=-Nmcb2MnmHU)

## Telemetry

VS Code Aster sends anonymous usage events, which you can turn off with the `vs-code-aster.enableTelemetry` setting. See [what is sent](https://simvia-tech.github.io/vs-code-aster/docs/telemetry).

## Contributing

Bug reports, ideas and pull requests are welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md) and the [development guide](https://simvia-tech.github.io/vs-code-aster/docs/development).

Thank you to all our contributors:

- Hadrien Riols - [Email](mailto:hadrien.riols@gmail.com)
- Basile Marchand - [Email](mailto:basile.marchand@simvia.tech)
- Ulysse Bouchet - [Email](mailto:ulysse.bouchet@simvia.tech) - [Website](https://ulyssebouchet.fr)

## License

This project is licensed under the GNU General Public License version 3 (GPL-3.0). See the [LICENSE](./LICENSE) file.

## Contact

Contact us at [ulysse.bouchet@simvia.tech](mailto:ulysse.bouchet@simvia.tech) or [basile.marchand@simvia.tech](mailto:basile.marchand@simvia.tech).
