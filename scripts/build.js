import ts from "typescript";
import { spawnSync } from "node:child_process";
import { cp, mkdir, readFile, writeFile, readdir } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
const types = spawnSync(
  process.execPath,
  ["node_modules/typescript/bin/tsc", "--noEmit"],
  { stdio: "inherit" },
);
if (types.status !== 0) process.exit(1);
const source = await readFile("packages/learning-engine/index.ts", "utf8");
await writeFile(
  "packages/learning-engine/index.js",
  ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ES2022,
    },
  }).outputText,
);
for (const name of ["apps", "packages"])
  await cp(name, "dist/" + name, {
    recursive: true,
    filter: (f) => !/(?:\.test\.js|\.ts|\.mjs)$/.test(f),
  });
await cp("package.json", "dist/package.json");
const hash = createHash("sha256");
for (const folder of ["dist/apps/web", "dist/packages"])
  for (const f of (await readdir(folder, { recursive: true })).sort()) {
    if (/\.(js|css|html|png|svg|webmanifest)$/.test(f))
      hash.update(await readFile(path.join(folder, f)));
  }
const sw = "dist/apps/web/sw.js";
await writeFile(
  sw,
  (await readFile(sw, "utf8")).replace(
    "labs-static-v1.2",
    "labs-static-" + hash.digest("hex").slice(0, 12),
  ),
);
await mkdir("dist/data", { recursive: true });
console.log("Distribution prête dans dist/.");
