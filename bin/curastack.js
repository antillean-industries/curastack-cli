#!/usr/bin/env node
import { spawnSync } from "node:child_process"
import { mkdtempSync, rmSync, existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

// The public face of a private tool.
//
// This package holds the name `curastack` on npm and nothing else. The scaffold itself lives
// in a private repository, and this bootstrapper shallow-clones it and hands over to the CLI
// inside it. Access to the repo is the whole permission model: anyone may run `npx curastack`,
// and only somebody who can already read the repository gets a project out of it. There is no
// token here, and nothing to leak — git uses whatever credentials the machine already has.
//
// Deliberately dependency-free and plain JavaScript: a bootstrapper that needed installing or
// building before it could bootstrap would defeat the point.

const TEMPLATE_REPO = "https://github.com/antillean-industries/curastack.git"

const args = process.argv.slice(2)

// `--template` means the caller already has a copy and wants that one. Honour it and clone
// nothing — this is the path the template's own tests use.
if (args.includes("--template")) {
  process.exit(run(process.execPath, [entryFor(process.cwd()), ...args]))
}

if (args.length === 0 || args[0] === "-h" || args[0] === "--help") {
  process.stdout.write(
    "curastack — Django, in TypeScript, for one operator\n\n" +
      "  npx curastack create <name> [options]\n" +
      "  npx curastack provision <name>\n" +
      "  npx curastack handoff <name>\n\n" +
      "Clones the private template and runs its CLI. You need read access to\n" +
      `${TEMPLATE_REPO}\n\n` +
      "Pass --template <path> to use a local checkout and skip the clone.\n",
  )
  process.exit(0)
}

// Detected, not guessed. Offering "git is not installed" as one of three possibilities when
// it is trivially checkable sends someone auditing their GitHub org membership over a missing
// binary. Verified by running this with git off the PATH.
if (run("git", ["--version"], true) !== 0) {
  process.stderr.write(
    "\ngit is not installed, or is not on your PATH.\n\n" +
      "curastack clones its template with git. Install it and try again.\n",
  )
  process.exit(1)
}

const checkout = mkdtempSync(join(tmpdir(), "curastack-"))

try {
  const cloned = run("git", ["clone", "--depth", "1", "--quiet", TEMPLATE_REPO, checkout])

  if (cloned !== 0) {
    process.stderr.write(
      `\ncould not clone ${TEMPLATE_REPO}\n\n` +
        "curastack is a private scaffold, so this means git could reach GitHub but\n" +
        "could not read that repository — either your credentials do not cover it,\n" +
        "or you are not a member of the antillean-industries organisation.\n\n" +
        "Check with: git ls-remote " +
        `${TEMPLATE_REPO}\n`,
    )
    process.exit(1)
  }

  // Hand over to the real CLI, pointing it at the checkout we just made. Everything after
  // this — the prompts, the pruning, the rename — is the template's own code.
  process.exit(run(process.execPath, [entryFor(checkout), ...args, "--template", checkout]))
} finally {
  rmSync(checkout, { recursive: true, force: true })
}

/** The template's CLI entry, and the node flags its TypeScript needs on this runtime. */
function entryFor(root) {
  const entry = join(root, "bin", "curastack.ts")
  if (!existsSync(entry)) {
    process.stderr.write(`no curastack CLI at ${entry}\n`)
    process.exit(1)
  }
  return entry
}

function run(command, argv, quiet = false) {
  // Node 22 needs the flag to strip types; 23+ does it by default and warns if told twice.
  const major = Number(process.versions.node.split(".")[0])
  const flags = command === process.execPath && major < 23 ? ["--experimental-strip-types"] : []
  const result = spawnSync(command, [...flags, ...argv], { stdio: quiet ? "ignore" : "inherit" })
  return result.status ?? 1
}
