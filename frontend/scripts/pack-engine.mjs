// Puts Roarly's Python where the in-browser version can load it (public/engine).
// Runs before every build; docs/DEPLOYMENT.md explains the in-browser version.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const engine = fileURLToPath(new URL("../public/engine/", import.meta.url));

const source = Object.fromEntries(
  readdirSync(join(root, "src"), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".py"))
    .map((entry) => join(entry.parentPath, entry.name))
    .sort()
    .map((file) => [relative(root, file).split(sep).join("/"), readFileSync(file, "utf8")])
);
writeFileSync(join(engine, "source.json"), JSON.stringify(source));

// The versions in requirements.txt, built for browsers. PyPI does not let other
// sites read its files, so they are served from here, checked first.
const WHEELS = [
  ["72/f6/1e52ce243ca792254f6223b4017c5667194c146ce9b88baf37bc5eb3d1c9/pymupdf-1.28.0-cp313-abi3-pyemscripten_2025_0_wasm32.whl", "74c6d00ba2a9aad3a635db73b07c15db462b480741d831a34a75a56535ebc22b"],
  ["d0/00/1e03a4989fa5795da308cd774f05b704ace555a70f9bf9d3be057b680bcf/python_docx-1.2.0-py3-none-any.whl", "3fd478f3250fbbbfd3b94fe1e985955737c145627498896a8a6bf81f4baf66c7"],
  ["0c/29/0348de65b8cc732daa3e33e67806420b2ae89bdce2b04af740289c5c6c8c/loguru-0.7.3-py3-none-any.whl", "31a33c10c8e1e10422bfd431aeb5d351c7cf7fa671e3c4df004162264b28220c"],
  ["e1/04/e8135ebd1ad02c56ec633277529b2602ff99ff634be76cdba5744cf554fd/python_multipart-0.0.32-py3-none-any.whl", "ff6d3f776f16878c894e52e107296ffc890e913c611b1a4ec6c44e2821fe2e23"],
];
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
await Promise.all(
  WHEELS.map(async ([path, expected]) => {
    const file = join(engine, path.split("/").pop());
    if (existsSync(file) && sha256(readFileSync(file)) === expected) return;
    const response = await fetch(`https://files.pythonhosted.org/packages/${path}`);
    if (!response.ok) throw new Error(`${path}: ${response.status}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (sha256(bytes) !== expected) throw new Error(`${path}: not the file that was tested`);
    writeFileSync(file, bytes);
  })
);
console.log(`Packed ${Object.keys(source).length} Python files and ${WHEELS.length} packages for the browser`);
