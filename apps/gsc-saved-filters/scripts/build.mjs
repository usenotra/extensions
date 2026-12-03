import { execFileSync } from "node:child_process";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { watch } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const targets = ["chrome", "firefox"];
const watching = process.argv.includes("--watch");

const manifestFor = (manifest, target, version) => {
  const { browser_specific_settings: gecko, ...rest } = manifest;
  return target === "firefox"
    ? {
        ...rest,
        permissions: rest.permissions.filter((permission) => permission !== "favicon"),
        version,
        browser_specific_settings: gecko,
      }
    : { ...rest, version };
};

const build = async ({ zip }) => {
  const pkg = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
  const manifest = JSON.parse(await readFile(join(root, "manifest.json"), "utf8"));
  await rm(dist, { recursive: true, force: true });

  for (const target of targets) {
    const out = join(dist, target);
    await mkdir(out, { recursive: true });
    await cp(join(root, "src"), join(out, "src"), { recursive: true });
    await cp(join(root, "icons"), join(out, "icons"), { recursive: true });
    await writeFile(
      join(out, "manifest.json"),
      `${JSON.stringify(manifestFor(manifest, target, pkg.version), null, 2)}\n`,
    );
    if (zip) {
      execFileSync("zip", ["-qr", join(dist, `${pkg.name}-${target}-${pkg.version}.zip`), "."], {
        cwd: out,
      });
    }
  }
  console.log(`Built ${targets.join(" + ")} into ${dist}`);
};

await build({ zip: !watching });

if (watching) {
  let timer;
  for (const path of ["src", "icons", "manifest.json"]) {
    watch(join(root, path), { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(() => build({ zip: false }).catch(console.error), 100);
    });
  }
  console.log("Watching for changes…");
}
