// Installs the Effect agent skill into .claude/skills after `pnpm install`, so coding agents
// follow Effect's own guidance. Skipped in CI and when it's already there; it never fails
// the install.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const skill = join(root, ".claude", "skills", "effect-ts");

if (process.env.CI || process.env.NOTRA_SKIP_SKILLS || existsSync(skill)) {
  process.exit(0);
}

const result = spawnSync(
  "npx",
  [
    "-y",
    "skills@1.11.0",
    "add",
    "Effect-TS/skills",
    "--skill",
    "effect-ts",
    "--agent",
    "claude-code",
    "--project",
    "--yes",
    "--copy",
    "--no-telemetry",
    "--no-lockfile",
    "--quiet",
  ],
  { cwd: root, stdio: "inherit", timeout: 60_000 },
);

if (result.status !== 0) {
  console.warn("Couldn't install the Effect skill; run `node scripts/setup-skills.mjs` to retry.");
}
