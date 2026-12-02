"use client";

import { Box, Check, FileCode2, FilePlus2, ListChecks, Play, SlidersHorizontal, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { BASE, DOCS, MARKETPLACE, REPO, faq } from "@/content";
import {
  Arrow,
  CardAction,
  Code,
  LinkButton,
  PartTitle,
  Pill,
  SiteHeader,
  cardClassName,
  cardTitleClassName,
} from "@/components/ui";

const navLink = "text-edf-noir underline-offset-4 hover:text-edf-bleu-fonce hover:underline";
const footerLink = "flex items-center gap-1.5 text-sm leading-5 text-edf-noir hover:underline";
const panel = "flex flex-col items-start gap-4 rounded-2xl bg-edf-gris-clair p-8";
const textLink = "font-bold text-edf-bleu-fonce underline-offset-4 hover:underline";

const Mono = ({ children }: { children: ReactNode }) => <code className="font-mono text-sm">{children}</code>;

function Section({ id, title, children, narrow = false }: { id?: string; title: string; children: ReactNode; narrow?: boolean }) {
  return (
    <section id={id} className={`mx-auto px-6 ${narrow ? "max-w-4xl pb-24" : "max-w-6xl pb-20"}`}>
      <PartTitle>{title}</PartTitle>
      {children}
    </section>
  );
}

const features: { icon: LucideIcon; title: string; href: string; text: ReactNode }[] = [
  {
    icon: FileCode2,
    title: "A language server for .comm files",
    href: "comm-files",
    text: "Completion of commands, keywords and values, hover documentation, signature help, live diagnostics with quick fixes and formatting, all read from the code_aster catalog.",
  },
  {
    icon: SlidersHorizontal,
    title: "A form for .export files",
    href: "export-files",
    text: "Create and edit .export files in a form that checks units, file types and directions as you type, and keeps every line it has no field for.",
  },
  {
    icon: Play,
    title: "Run and read the errors",
    href: "running",
    text: "One click runs the study. Alarms, errors and tracebacks land in the Problems panel, on the .comm line that caused them.",
  },
  {
    icon: Box,
    title: "A 3D mesh viewer",
    href: "mesh-viewer",
    text: "Open any .med file and explore its volume, face, edge and node groups. Highlight a group from its name in the .comm.",
  },
  {
    icon: FilePlus2,
    title: "Generate a study",
    href: "study-generator",
    text: "Pick a mesh and a scenario (static, nonlinear, modal) and get a runnable .comm and .export, with the real group names of your mesh.",
  },
  {
    icon: ListChecks,
    title: "Validate before you run",
    href: "validation",
    text: "Catch undefined concepts, unused results and units missing from the .export before code_aster does, with a readable report.",
  },
];

const steps = [
  { n: "Step 1", t: "Start", d: "Generate a study from your mesh, or open an existing .comm and .export." },
  { n: "Step 2", t: "Write", d: "Complete commands from the catalog, check groups in the viewer, fix what the diagnostics flag." },
  { n: "Step 3", t: "Validate", d: "Check concepts and file units across the .comm and the .export in one command." },
  { n: "Step 4", t: "Run", d: "Launch code_aster from the editor and jump from each error to its line." },
];

const viewerPoints = [
  "Every named group of the .med file, searchable, bucketed by kind",
  "Select a group name in the .comm to highlight it in 3D",
  "Bounding box, wireframe and turntable modes",
  "Screenshots and video recordings of the view",
  "Meshes with millions of nodes load progressively",
];

const navLinks = [
  { label: "Features", href: "#features" },
  { label: "Mesh viewer", href: "#viewer" },
  { label: "Install", href: "#install" },
  { label: "Docs", href: DOCS },
  { label: "GitHub", href: REPO },
];

export default function Home({ version }: { version: string }) {
  return (
    <>
      <SiteHeader>
        <nav
          aria-label="Main"
          className="flex items-center gap-[30px] rounded-b-2xl border-b border-edf-gris-moyen bg-white px-6 py-2 md:px-10"
        >
          <a href={`${BASE}/`} className="flex shrink-0 items-center gap-3">
            <img src={`${BASE}/images/mark.svg`} alt="" className="size-8" />
            <span className="text-xl font-bold text-edf-bleu-fonce">VS Code Aster</span>
          </a>
          <ul className="ml-auto flex items-center gap-[30px]">
            {navLinks.map((l, i) => (
              <li key={l.href} className={i < 3 ? "hidden lg:block" : "hidden sm:block"}>
                <a className={navLink} href={l.href}>
                  {l.label}
                </a>
              </li>
            ))}
            <li>
              <LinkButton href={MARKETPLACE} external>
                Install
              </LinkButton>
            </li>
          </ul>
        </nav>
      </SiteHeader>

      <main>
        <section className="mx-auto flex max-w-6xl flex-col items-center px-6 pt-16 pb-20 text-center md:pt-24">
          <Pill color="blue">Free on the VS Code Marketplace · v{version}</Pill>
          <h1 className="mt-6 max-w-4xl font-soft text-4xl font-normal text-balance text-edf-bleu-fonce md:text-6xl">
            code_aster studies, written in VS Code
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-balance text-edf-noir">
            VS Code Aster turns Visual Studio Code into a code_aster workbench: smart editing of command files, a form for
            export files, a 3D mesh viewer and one-click runs, with errors reported where you can fix them.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-6">
            <LinkButton href={MARKETPLACE} external>
              Install from the Marketplace
            </LinkButton>
            <LinkButton href={DOCS} variant="secondary">
              Read the docs
            </LinkButton>
          </div>
          <div className="mt-14 w-full rounded-2xl bg-edf-gris-clair p-3 md:p-5">
            <img
              src={`${BASE}/images/vscode_aster.gif`}
              alt="Editing a code_aster study in VS Code with VS Code Aster"
              className="w-full border border-edf-gris-moyen bg-white"
            />
          </div>
        </section>

        <Section id="features" title="Everything a code_aster study needs, in one editor">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {features.map(({ icon: Icon, title, href, text }) => (
              <a key={href} href={`${DOCS}${href}`} className={`${cardClassName} gap-3 p-8`}>
                <Icon aria-hidden className="size-7 text-edf-bleu-moyen" />
                <h3 className={`${cardTitleClassName} font-bold`}>{title}</h3>
                <p className="flex-1 text-edf-noir">{text}</p>
                <CardAction>Read more</CardAction>
              </a>
            ))}
          </div>
        </Section>

        <Section id="viewer" title="See your mesh without leaving the editor">
          <div className="grid items-center gap-10 lg:grid-cols-[3fr_2fr]">
            <div className="rounded-2xl bg-edf-gris-clair p-3 md:p-5">
              <img
                src={`${BASE}/images/viewer-screenshot.png`}
                alt="The VS Code Aster mesh viewer showing the groups of a .med mesh"
                className="w-full border border-edf-gris-moyen bg-white"
                loading="lazy"
              />
            </div>
            <div className="flex flex-col items-start gap-6">
              <p className="text-lg text-edf-noir">
                Click a <Mono>.med</Mono> file in the explorer and it opens in an interactive viewer built on VTK.js. No
                separate pre-processor to start just to check a group name.
              </p>
              <ul className="flex flex-col gap-3">
                {viewerPoints.map((p) => (
                  <li key={p} className="flex gap-3 text-edf-noir">
                    <Check aria-hidden className="mt-0.5 size-5 shrink-0 text-edf-orange-fonce" />
                    {p}
                  </li>
                ))}
              </ul>
              <LinkButton href={`${DOCS}mesh-viewer`} variant="secondary">
                Mesh viewer guide
              </LinkButton>
            </div>
          </div>
        </Section>

        <Section title="From mesh to results in four steps">
          <ol className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {steps.map((s) => (
              <li key={s.n} className="flex flex-col items-start gap-3 rounded-2xl border border-edf-gris-moyen bg-white p-8">
                <Pill color="orange">{s.n}</Pill>
                <h3 className="text-lg font-bold text-edf-bleu-fonce">{s.t}</h3>
                <p className="text-edf-noir">{s.d}</p>
              </li>
            ))}
          </ol>
        </Section>

        <Section title="Works with the code_aster you already have">
          <div className="grid gap-6 md:grid-cols-2">
            <div className={panel}>
              <Pill color="blue">Docker</Pill>
              <h3 className="text-2xl font-medium text-edf-bleu-fonce">With cave</h3>
              <p className="text-edf-noir">
                <a className={textLink} href="https://github.com/simvia-tech/cave">
                  cave
                </a>{" "}
                runs code_aster from Docker images. Switch versions from the status bar: completions and checks follow the
                catalog of the version you run.
              </p>
            </div>
            <div className={panel}>
              <Pill color="green">Native</Pill>
              <h3 className="text-2xl font-medium text-edf-bleu-fonce">With your own install</h3>
              <p className="text-edf-noir">
                A Linux build, the Windows installer or a cluster module: run <Mono>Locate code_aster install</Mono>, pick
                the folder, and the run command and catalog are set for you.
              </p>
            </div>
          </div>
          <p className="mt-8 text-center text-edf-noir">
            Neither yet? Editing still works with the bundled code_aster 16.7 catalog.
          </p>
        </Section>

        <Section id="install" title="Install VS Code Aster">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className={panel}>
              <Pill color="green">Recommended</Pill>
              <h3 className="text-2xl font-medium text-edf-bleu-fonce">From the Marketplace</h3>
              <p className="text-edf-noir">
                Install it from the Marketplace, then open a <Mono>.comm</Mono> or <Mono>.export</Mono> file. The language
                features work with any Python 3.10 or later, found by the extension, with nothing to install.
              </p>
              <LinkButton href={MARKETPLACE} external>
                Install from the Marketplace
              </LinkButton>
              <p className="text-edf-noir">Or from a terminal:</p>
              <Code>code --install-extension simvia.vs-code-aster</Code>
            </div>
            <div className={panel}>
              <Pill color="orange">Offline</Pill>
              <h3 className="text-2xl font-medium text-edf-bleu-fonce">From a .vsix file</h3>
              <p className="text-edf-noir">
                Download <Mono>vs-code-aster-{version}.vsix</Mono> from the releases page, then run{" "}
                <strong>Extensions: Install from VSIX...</strong> from the Command Palette.
              </p>
              <LinkButton href={`${REPO}/releases`} external>
                Releases on GitHub
              </LinkButton>
              <p className="text-sm text-edf-gris-fonce">
                Needs a Python 3.10 or later for the language features; the mesh viewer needs none. See the{" "}
                <a className={textLink} href={`${DOCS}installation`}>
                  installation guide
                </a>
                .
              </p>
            </div>
          </div>
        </Section>

        <Section id="faq" title="Frequently asked questions" narrow>
          <div className="divide-y divide-edf-gris-moyen border-y border-edf-gris-moyen">
            {faq.map((f) => (
              <details key={f.q} className="group py-5">
                <summary className="group/q flex cursor-pointer items-center justify-between gap-4 font-bold text-edf-bleu-fonce">
                  <span className="underline-offset-4 group-hover/q:underline">{f.q}</span>
                  <span aria-hidden className="select-none text-2xl leading-none text-edf-orange-fonce group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 max-w-3xl text-edf-noir">
                  {f.a.split("`").map((part, i) => (i % 2 ? <Mono key={i}>{part}</Mono> : part))}
                </p>
              </details>
            ))}
          </div>
        </Section>
      </main>

      <footer role="contentinfo" className="rounded-t-2xl border-t border-edf-gris-moyen bg-white px-6 pt-12 pb-8 md:px-10">
        <div className="mb-10">
          <a href="https://simvia.tech" className="inline-block">
            <img src={`${BASE}/images/simvia-logo.svg`} alt="Simvia" className="w-40" />
          </a>
        </div>
        <nav aria-label="Footer">
          <ul className="flex list-none flex-wrap gap-x-10 gap-y-4">
            <li>
              <a className={footerLink} href={DOCS}>
                Documentation
              </a>
            </li>
            {[
              ["Marketplace", MARKETPLACE],
              ["GitHub", REPO],
              ["Releases", `${REPO}/releases`],
              ["Changelog", `${REPO}/blob/main/CHANGELOG.md`],
              ["Roadmap", `${REPO}/blob/main/ROADMAP.md`],
              ["simvia.tech", "https://simvia.tech"],
            ].map(([label, href]) => (
              <li key={label}>
                <a className={footerLink} href={href}>
                  {label} <Arrow external className="size-4" />
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <p className="mt-8 text-sm text-edf-gris-fonce">VS Code Aster © 2026 Simvia. Released under the GPL-3.0 license.</p>
      </footer>
    </>
  );
}
