"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Moon, Sun } from "lucide-react";
import { parseState, previewPath } from "./selection";

function GalleryLink() {
  const state = parseState(useSearchParams().get("state"));
  return (
    <Link className="nav-link" href={previewPath(state)} aria-current="page">
      Gallery
    </Link>
  );
}

function toggleTheme() {
  const root = document.documentElement;
  const dark = root.classList.toggle("dark");
  root.dataset.theme = dark ? "dark" : "light";
  try {
    localStorage.setItem("stateform-theme", root.dataset.theme);
  } catch {
    // Keep the toggle usable when storage is disabled.
  }
}

export function Header() {
  const path = usePathname();
  return (
    <header className="topbar">
      <div className="wrap topbar-inner">
        <Link className="brand-mark" href="/" aria-label="stateform home">
          <span className="brand-tile" aria-hidden="true">
            <svg viewBox="0 0 23 23" width="17" height="17">
              {Array.from({ length: 9 }, (_, i) => (
                <rect
                  key={i}
                  x={(i % 3) * 8.5}
                  y={Math.floor(i / 3) * 8.5}
                  width="6"
                  height="6"
                  rx="1.2"
                  fill="currentColor"
                  opacity={i === 4 ? 1 : 0.78}
                />
              ))}
            </svg>
          </span>
          <span className="brand-name">stateform</span>
        </Link>
        <nav className="navigation" aria-label="Main">
          {path === "/" || path.startsWith("/styles/") ? (
            <Suspense
              fallback={
                <Link className="nav-link" href="/">
                  Gallery
                </Link>
              }
            >
              <GalleryLink />
            </Suspense>
          ) : (
            <Link className="nav-link" href="/">
              Gallery
            </Link>
          )}
          <Link
            className="nav-link"
            href="/workflows"
            aria-current={path === "/workflows" ? "page" : undefined}
          >
            Workflows
          </Link>
          <Link
            className="nav-link"
            href="/install"
            aria-current={path === "/install" ? "page" : undefined}
          >
            Install
          </Link>
          <button
            className="icon-btn ml-1"
            aria-label="Toggle theme"
            title="Toggle theme"
            onClick={toggleTheme}
          >
            <Moon size={15} className="dark:hidden" />
            <Sun size={16} className="hidden dark:block" />
          </button>
        </nav>
      </div>
    </header>
  );
}
