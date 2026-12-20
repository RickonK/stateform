import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const require = createRequire(import.meta.url);
const workspace = mkdtempSync(join(tmpdir(), "stateform-install-"));

function install(item, example) {
  const cwd = join(workspace, item);
  mkdirSync(join(cwd, "app"), { recursive: true });
  for (const file of ["components.json", "package.json", "tsconfig.json", "app/globals.css"]) {
    copyFileSync(file, join(cwd, file));
  }
  symlinkSync(resolve("node_modules"), join(cwd, "node_modules"), "junction");

  const json = resolve(`public/r/${item}.json`);
  const bundle = JSON.parse(readFileSync(json, "utf8"));
  for (const file of bundle.files) {
    assert.ok(file.content === readFileSync(file.path, "utf8"), `Rebuild ${item}: stale ${file.path}`);
  }
  const source = process.env.STATEFORM_REGISTRY_URL
    ? new URL(`${item}.json`, process.env.STATEFORM_REGISTRY_URL).href
    : json;
  execFileSync("shadcn", ["add", source, "--yes"], { cwd, stdio: "inherit" });
  writeFileSync(join(cwd, "example.tsx"), example);
  execFileSync(process.execPath, [
    require.resolve("typescript/bin/tsc"), "--noEmit", "false", "--outDir", "dist",
    "--jsx", "react-jsx", "--module", "commonjs", "--moduleResolution", "node",
  ], { cwd, stdio: "inherit" });
  return join(cwd, "dist/components/stateform");
}

function checkStatus(component, props) {
  const markup = renderToStaticMarkup(createElement(component, props));
  assert.match(markup, /<svg\b[^>]*role="status"/);
  assert.ok(markup.includes(`aria-label="AI state: ${props.state}"`));
  assert.doesNotMatch(markup, /NaN|Infinity/);
}

try {
  const full = install("stateform", `
    import { Stateform, StateformBadge } from "@/components/stateform";
    export const example = <><Stateform state="thinking" /><StateformBadge state="done" /></>;
  `);
  const { Stateform, StateformBadge, STATEFORM_VARIANTS, STATEFORM_STATES, STATEFORM_VARIANT_METADATA } = require(full);
  assert.match(renderToStaticMarkup(createElement(StateformBadge, { state: "done" })), /AI state: success/);

  for (const variant of STATEFORM_VARIANTS) {
    const name = `Stateform${STATEFORM_VARIANT_METADATA[variant].name}`;
    const single = install(`stateform-${variant}`, `
      import { ${name} } from "@/components/stateform/renderers/${variant}";
      export const example = <${name} state="thinking" size={32} />;
    `);
    assert.deepEqual(readdirSync(join(single, "renderers")), [`${variant}.js`]);
    const renderer = require(join(single, "renderers", variant))[name];
    for (const state of STATEFORM_STATES) {
      checkStatus(renderer, { state });
      checkStatus(Stateform, { state, variant });
    }
    console.log(`${name}: standalone and full package passed ${STATEFORM_STATES.length} states.`);
  }
} finally {
  rmSync(workspace, { recursive: true, force: true });
}
