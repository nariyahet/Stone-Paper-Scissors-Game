import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";

const rootDir = path.resolve(import.meta.dirname, "..");

function verifyStaticBuild() {
  const htmlPath = path.join(rootDir, "index.html");
  const cssPath = path.join(rootDir, "index.css");
  const jsFiles = ["game-core.js", "effects.js", "index.js"];

  assert.ok(fs.existsSync(htmlPath), "index.html missing");
  assert.ok(fs.existsSync(cssPath), "index.css missing");

  const html = fs.readFileSync(htmlPath, "utf8");
  const css = fs.readFileSync(cssPath, "utf8");

  // Verify every local script/stylesheet reference exists and uses GitHub Pages-safe relative paths
  const refRegex = /(?:src|href)="([^"]+)"/g;
  let match;
  const checkedRefs = [];
  while ((match = refRegex.exec(html)) !== null) {
    const rawRef = match[1];
    if (rawRef.startsWith("data:")) continue;
    assert.ok(!rawRef.startsWith("/"), `Path must be relative for GitHub Pages: ${rawRef}`);
    assert.ok(!/^https?:\/\//i.test(rawRef), `Unexpected external asset dependency: ${rawRef}`);
    const refPath = rawRef.split("?")[0];
    const resolved = path.join(rootDir, refPath);
    assert.ok(fs.existsSync(resolved), `Missing referenced asset: ${refPath}`);
    checkedRefs.push(rawRef);
  }
  assert.ok(checkedRefs.includes("index.css?v=2.2.0"), "Expected index.css?v=2.2.0 cache-busted stylesheet");

  // Verify JS syntax for every browser script
  for (const file of jsFiles) {
    const full = path.join(rootDir, file);
    assert.ok(fs.existsSync(full), `Missing script: ${file}`);
    const code = fs.readFileSync(full, "utf8");
    new vm.Script(code, { filename: file });
  }

  // Verify CSS brace balance and responsive media queries
  let depth = 0;
  for (const ch of css) {
    if (ch === "{") depth++;
    else if (ch === "}") depth--;
    assert.ok(depth >= 0, "Unbalanced closing brace in index.css");
  }
  assert.equal(depth, 0, "Unclosed brace in index.css");
  assert.ok(css.includes("@media (max-width: 600px)"), "Missing mobile responsive breakpoint");
  assert.ok(css.includes("@media (max-width: 900px)"), "Missing tablet responsive breakpoint");

  console.log("Static production build verification passed.");
  console.log("Verified local assets:", checkedRefs.join(", "));
}

verifyStaticBuild();
