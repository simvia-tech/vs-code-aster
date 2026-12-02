export const BASE = "/vs-code-aster";
export const REPO = "https://github.com/simvia-tech/vs-code-aster";
export const DOCS = `${BASE}/docs/`;
export const MARKETPLACE = "https://marketplace.visualstudio.com/items?itemName=simvia.vs-code-aster";

export const faq = [
  {
    q: "What is VS Code Aster?",
    a: "A free, open-source Visual Studio Code extension for code_aster, the finite element solver developed by EDF. It adds a language server for .comm command files, a form editor for .export files, a 3D viewer for .med meshes, and runs studies from the editor with errors shown in the Problems panel.",
  },
  {
    q: "Do I need code_aster installed to use it?",
    a: "No. Editing works out of the box: the extension ships a code_aster 16.7 command catalog. To run studies, use cave (code_aster in Docker, with version switching) or point the extension to an existing code_aster install.",
  },
  {
    q: "Does it work with my code_aster version?",
    a: "Yes. With cave, completions and checks are read from the catalog of the version you selected. With a native install, run `Locate code_aster install` and the catalog of that install is used.",
  },
  {
    q: "Does it work on Windows?",
    a: "Yes, natively with the code_aster Windows installer, or through WSL. Remote sessions (SSH, WSL, containers) are supported: the language server runs where your files are.",
  },
  {
    q: "What do I need installed?",
    a: "A Python 3.10 or later, any version including 3.14: the language server's libraries ship with the extension, so there is nothing to pip install, and the extension finds your Python by itself. The mesh viewer and the study generator need no Python at all.",
  },
  {
    q: "Is it free?",
    a: "Yes. VS Code Aster is released under the GPL-3.0 license and developed by Simvia. Bug reports and contributions are welcome on GitHub.",
  },
];
