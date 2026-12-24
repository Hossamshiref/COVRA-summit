// Run after next build, once Next has removed its temporary files.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const traces = readdirSync(".next", { recursive: true })
  .filter((name) => name.endsWith(".nft.json"))
  .map((name) => join(".next", name));
const files = new Set(read(".next/required-server-files.json").files);
let wallet;
for (const trace of traces) {
  const paths = read(trace).files.map((name) =>
    relative(process.cwd(), resolve(dirname(trace), name)).split(sep).join("/"),
  );
  for (const name of paths) files.add(name);
  if (trace.endsWith(join("ticket", "[id]", "wallet", "route.js.nft.json"))) {
    wallet = paths;
  }
}
assert.ok(wallet?.includes("public/media/icon.png"), "Missing wallet icon");
for (const file of files) {
  assert.ok(existsSync(file), "Missing runtime file: " + file);
  assert.doesNotMatch(file, /^(?:\.git\/|\.vercel\/|\.env(?:\.|$)|\.next\/(?:lock|export-detail\.json)$)/);
}
console.log(traces.length, "traces checked,", files.size, "runtime files verified");
