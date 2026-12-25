import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { watch } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import * as esbuild from "esbuild";
import { zipSync } from "fflate";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
// Geist Mono, the design system's code font, comes from its Fontsource package.
const geistMonoDir = dirname(require.resolve("@fontsource-variable/geist-mono/package.json"));
const geistMono = join(geistMonoDir, "files", "geist-mono-latin-wght-normal.woff2");
const geistMonoLicense = join(geistMonoDir, "LICENSE");
const dist = join(root, "dist");

// Zips a directory with paths relative to it, in JavaScript so the build needs no zip binary.
const zipDir = async (dir, file) => {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  const files = {};
  for (const entry of entries.filter((item) => item.isFile())) {
    const path = join(entry.parentPath, entry.name);
    files[
      path
        .slice(dir.length + 1)
        .split(/[\\/]/)
        .join("/")
    ] = await readFile(path);
  }
  await writeFile(file, zipSync(files, { level: 9 }));
};

const targets = ["chrome", "firefox"];
const watching = process.argv.includes("--watch");

// popup.js runs in the popup; page.js is injected into the inspected tab on demand;
// robots.js explains the bots on robots.txt files, where the browser runs it by itself;
// sitemap.js counts the pages in each sitemap an index lists, also run by the browser;
// background.js opens the getting-started page after install and adds the link context menu.
const entryPoints = {
  popup: join(root, "src/popup/main.ts"),
  page: join(root, "src/page/main.ts"),
  background: join(root, "src/background/main.ts"),
  robots: join(root, "src/robots/main.ts"),
  sitemap: join(root, "src/sitemap/main.ts"),
};

// Chrome runs the background script as a service worker, Firefox as an event page.
const manifestFor = (manifest, target, version) => {
  const { browser_specific_settings: gecko, ...rest } = manifest;
  return target === "firefox"
    ? {
        ...rest,
        version,
        background: { scripts: [rest.background.service_worker] },
        browser_specific_settings: gecko,
      }
    : { ...rest, version };
};

const build = async ({ zip }) => {
  const pkg = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
  const manifest = JSON.parse(await readFile(join(root, "manifest.json"), "utf8"));
  await rm(dist, { recursive: true, force: true });

  // Store reviewers read the bundles, so they stay unminified.
  const bundle = await esbuild.build({
    entryPoints,
    bundle: true,
    format: "iife",
    target: ["chrome120", "firefox140"],
    legalComments: "none",
    loader: { ".svg": "text" },
    write: false,
    outdir: "out",
    logLevel: "warning",
  });

  for (const target of targets) {
    const out = join(dist, target);
    await mkdir(out, { recursive: true });
    await cp(join(root, "public"), out, { recursive: true });
    await cp(join(root, "icons"), join(out, "icons"), { recursive: true });
    await cp(geistMono, join(out, "fonts", "geist-mono.woff2"));
    await cp(geistMonoLicense, join(out, "fonts", "GEIST-MONO-OFL.txt"));
    for (const file of bundle.outputFiles) {
      await writeFile(join(out, file.path.split(/[\\/]/).pop()), file.contents);
    }
    await writeFile(
      join(out, "manifest.json"),
      `${JSON.stringify(manifestFor(manifest, target, pkg.version), null, 2)}\n`,
    );
    if (zip) {
      await zipDir(out, join(dist, `${pkg.name}-${target}-${pkg.version}.zip`));
    }
  }
  console.log(`Built ${targets.join(" + ")} into ${dist}`);
};

await build({ zip: !watching });

if (watching) {
  let timer;
  for (const path of ["src", "public", "icons", "manifest.json"]) {
    watch(join(root, path), { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(() => build({ zip: false }).catch(console.error), 100);
    });
  }
  console.log("Watching for changes…");
}
