import { Header } from "@/components/showcase/header";
import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistPixelSquare } from "geist/font/pixel/square";
import "./globals.css";

export const metadata: Metadata = {
  title: "stateform — Animated AI agent states",
  description:
    "Zero-dependency, rule-based morphing AI agent state animations across fourteen geometries and 23 agent states. Built for React, TypeScript, Tailwind CSS, and shadcn.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`dark ${GeistSans.variable} ${GeistPixelSquare.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
          try {
            if (localStorage.getItem("stateform-theme") === "light") {
              document.documentElement.dataset.theme = "light";
              document.documentElement.classList.remove("dark");
            }
          } catch {}
        `,
          }}
        />
      </head>
      <body className="min-h-dvh antialiased selection:bg-foreground selection:text-background">
        <Header />
        {children}
      </body>
    </html>
  );
}
