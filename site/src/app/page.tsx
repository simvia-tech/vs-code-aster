import { readFileSync } from "node:fs";
import { join } from "node:path";
import Home from "@/components/Home";
import { faq, MARKETPLACE, REPO } from "@/content";

const { version } = JSON.parse(readFileSync(join(process.cwd(), "..", "package.json"), "utf8"));

export default function Page() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "VS Code Aster",
        applicationCategory: "DeveloperApplication",
        operatingSystem: "Linux, macOS, Windows",
        softwareVersion: version,
        license: "https://www.gnu.org/licenses/gpl-3.0.html",
        url: "https://simvia-tech.github.io/vs-code-aster/",
        codeRepository: REPO,
        downloadUrl: MARKETPLACE,
        publisher: { "@type": "Organization", name: "Simvia", url: "https://simvia.tech" },
        description:
          "Visual Studio Code extension for code_aster: .comm language server, .export form editor, .med mesh viewer and run integration.",
      },
      {
        "@type": "FAQPage",
        mainEntity: faq.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a.replaceAll("`", "") },
        })),
      },
    ],
  };

  return (
    <>
      {/* nosemgrep: static data built at compile time, with "<" escaped so it cannot close the tag */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replaceAll("<", "\\u003c") }} />
      <Home version={version} />
    </>
  );
}
