// Publish the same player at the root of a separate GitHub Pages site.
// Only the tracked public files under stage/ belong in the deployment.
import { execFileSync } from "node:child_process";
import { copyFileSync, lstatSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const build = resolve(root, ".build");
const domain = "stages.mechenable.com";
const files = execFileSync("git", ["ls-files", "-z", "--", "stage/"], { cwd: root, encoding: "utf8" }).split("\0").filter(Boolean);
if (!files.includes("stage/index.html")) throw new Error("No Stages entry point");
mkdirSync(build, { recursive: true });
if (!lstatSync(build).isDirectory()) throw new Error("The build directory must be local");
const out = join(build, "stages");
rmSync(out, { recursive: true, force: true });
for (const file of files) {
  const input = join(root, file);
  const target = join(out, file.slice("stage/".length));
  if (!lstatSync(input).isFile()) throw new Error("Expected regular file at " + file);
  mkdirSync(dirname(target), { recursive: true });
  if (file === "stage/index.html") {
    const html = readFileSync(input, "utf8").replace('rel="canonical" href="https://mechenable.com/stage/"',
      'rel="canonical" href="https://' + domain + '/"');
    if (!html.includes('rel="canonical" href="https://' + domain + '/"')) throw new Error("Missing Stages canonical URL");
    writeFileSync(target, html);
  } else copyFileSync(input, target);
}
writeFileSync(join(out, "CNAME"), domain + "\n");
writeFileSync(join(out, ".nojekyll"), "");
console.log("Standalone Stages build in .build/stages/ (" + files.length + " source files)");
