import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const files = process.argv.slice(2);
if (!files.length) throw new Error("Pass one or more HTML files.");
let checked = 0;
for (const file of files) {
  const html = readFileSync(file, "utf8");
  const tags = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
  for (let i = 0; i < tags.length; i++) {
    const attrs = tags[i][1], source = tags[i][2];
    if (/\bsrc\s*=/.test(attrs) || !source.trim()) continue;
    const temp = join(tmpdir(), "shebamate-" + process.pid + "-" + checked + ".mjs");
    writeFileSync(temp, source);
    const result = spawnSync(process.execPath, ["--check", temp], { encoding: "utf8" });
    unlinkSync(temp);
    if (result.status !== 0) {
      process.stderr.write("Syntax error in " + file + ", inline script " + (i + 1) + ":\n");
      process.stderr.write(result.stderr || result.stdout);
      process.exit(result.status || 1);
    }
    checked++;
  }
}
console.log("Checked " + checked + " inline JavaScript blocks across " + files.length + " HTML files.");
