import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const body = localFont({
  src: [
    { path: "../assets/fonts/EDF2020W05-Light.woff2", weight: "300", style: "normal" },
    { path: "../assets/fonts/EDF2020W05-Regular.woff2", weight: "400", style: "normal" },
    { path: "../assets/fonts/EDF2020W05-Italic.woff2", weight: "400", style: "italic" },
    { path: "../assets/fonts/EDF2020W05-Bold.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  variable: "--font-body",
  adjustFontFallback: "Arial",
});

const soft = localFont({
  src: "../assets/fonts/EDF2020Soft-Italic.woff2",
  weight: "400",
  style: "normal",
  display: "swap",
  variable: "--font-soft",
  adjustFontFallback: "Arial",
});

const url = "https://simvia-tech.github.io/vs-code-aster/";
const description =
  "VS Code Aster brings code_aster into Visual Studio Code: a language server for .comm files, a form editor for .export files, a 3D .med mesh viewer and one-click runs.";

export const metadata: Metadata = {
  metadataBase: new URL(url),
  title: "VS Code Aster: code_aster in Visual Studio Code",
  description,
  alternates: { canonical: url },
  icons: { icon: "/vs-code-aster/favicon.svg" },
  openGraph: { title: "VS Code Aster", description, url, type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${soft.variable}`}>
      <body>{children}</body>
    </html>
  );
}
