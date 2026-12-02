// Copies the audit core from the sibling purchase-audit repo so the extension runs with no build step.
// Usage: node scripts/sync.js   (expects ../purchase-audit next to this repo)
import { copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
copyFileSync(join(here, "..", "..", "purchase-audit", "src", "audit.js"), join(here, "..", "src", "audit.js"));
console.log("audit.js synced");
