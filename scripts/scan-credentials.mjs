import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z"], { cwd: root, encoding: "utf8" })
  .split("\0")
  .filter(name => /^(?:src\/|scripts\/|\.github\/workflows\/|next\.config\.ts$)/.test(name) &&
    /\.(?:[cm]?[jt]sx?|json|ya?ml)$/.test(name));
const signature = /\b(?:sb_secret_[\w-]{12,}|sk-(?:proj-)?[\w-]{20,}|AIza[\w-]{30,}|eyJ[\w-]{8,}\.[\w-]{10,}\.[\w-]{10,})|-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----|postgres(?:ql)?:\/\/[^\s:/]+:[^\s@]+@/g;
const synthetic = /synthetic|placeholder|example\.test/;
let findings = 0;
for (const name of new Set(files)) {
  const source = readFileSync(new URL(name, new URL("../", import.meta.url)), "utf8");
  for (const match of source.matchAll(signature)) {
    const line = source.slice(0, match.index).split("\n").length;
    const knownTest = /\/__tests__\/|^scripts\/test-/.test(name);
    if (knownTest && (synthetic.test(match[0]) || (name.endsWith("/env-and-credential-hygiene.test.ts") && /^eyJ/.test(match[0])))) continue;
    console.error(`Credential-shaped value at ${name}:${line} (value withheld)`);
    findings++;
  }
}
console.log(`Credential scan: ${new Set(files).size} source files, ${findings} unexpected matches.`);
if (findings) process.exitCode = 1;
