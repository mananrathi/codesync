import { build } from "esbuild";
import { mkdir, readFile, writeFile, copyFile } from "node:fs/promises";
const dir = "public/engines/";
await mkdir(dir, { recursive: true });
await build({
  entryPoints: ["runtime/javascript.js"],
  outfile: dir + "javascript.js",
  bundle: true,
  format: "iife",
  platform: "browser",
  minify: true,
});
const py = "node_modules/pyodide/";
for (const f of ["python_stdlib.zip", "pyodide.asm.wasm", "pyodide-lock.json"])
  await copyFile(py + f, dir + f);
const parts = await Promise.all(
  [py + "pyodide.js", py + "pyodide.asm.js", "runtime/python.js"].map((f) =>
    readFile(f, "utf8"),
  ),
);
await writeFile(dir + "python.js", parts.join("\n;\n"));
