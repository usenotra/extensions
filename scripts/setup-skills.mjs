// Installs the Effect agent skill into .claude/skills after `pnpm install`, so coding agents
// follow Effect's own guidance. It downloads one Markdown file from a pinned commit of
// Effect-TS/skills (nothing is run), is skipped in CI and never fails the install. To update the
// skill, change `commit` after reviewing the new version.
import { existsSync } from "node:fs";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const commit = "155c50c911f9c99c294ef8a4461981c5bbe6453e";
const source = `https://raw.githubusercontent.com/Effect-TS/skills/${commit}/skills/effect-ts/SKILL.md`;

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const skill = join(root, ".claude", "skills", "effect-ts", "SKILL.md");

// The file is written whole and renamed into place, so if it exists the install finished.
if (process.env.CI || process.env.NOTRA_SKIP_SKILLS || existsSync(skill)) {
  process.exit(0);
}

try {
  const response = await fetch(source, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) {
    throw new Error(`GitHub answered ${response.status}`);
  }
  const text = await response.text();
  await mkdir(dirname(skill), { recursive: true });
  await writeFile(`${skill}.tmp`, text);
  await rename(`${skill}.tmp`, skill);
} catch (error) {
  console.warn(
    `Couldn't install the Effect skill (${error instanceof Error ? error.message : error}); run \`node scripts/setup-skills.mjs\` to retry.`,
  );
}
