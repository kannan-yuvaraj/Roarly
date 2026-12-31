// Runs Roarly's Python inside the visitor's browser. lib/engine.ts starts it
// and passes requests in; nothing a visitor adds is sent anywhere.
const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.29.5/full/";
// Put next to this file by scripts/pack-engine.mjs.
const WHEELS = [
  "pymupdf-1.28.0-cp313-abi3-pyemscripten_2025_0_wasm32.whl",
  "python_docx-1.2.0-py3-none-any.whl",
  "loguru-0.7.3-py3-none-any.whl",
  "python_multipart-0.0.32-py3-none-any.whl",
];

importScripts(PYODIDE + "pyodide.js");

// The e-book converter (pandoc, GPL), fetched the first time someone wants an e-book.
const PANDOC = "https://unpkg.com/pandoc-wasm@1.2.0/src/pandoc.wasm";
const PANDOC_CHECK = "sha256-7Nb+Lsag9qftYkD03x2KpMa0KHLLoL+NiwwC8SHc2ew=";
let pandoc = null;
async function convert(options, inputs) {
  pandoc ??= Promise.all([
    import("https://cdn.jsdelivr.net/npm/pandoc-wasm@1.2.0/core.js/+esm"),
    fetch(PANDOC, { integrity: PANDOC_CHECK }).then((r) => r.arrayBuffer()),
  ]).then(([core, wasm]) => core.createPandocInstance(wasm));
  pandoc.catch(() => (pandoc = null)); // offline now is not offline for ever
  const files = {};
  for (const [name, bytes] of inputs.toJs({ dict_converter: Array.from })) files[name] = new Blob([bytes]);
  const wanted = JSON.parse(options);
  const result = await (await pandoc).convert(wanted, null, files);
  const book = result.files[wanted["output-file"]];
  if (!book) throw new Error(result.stderr);
  return new Uint8Array(await book.arrayBuffer());
}

const save = (py, load) =>
  new Promise((done) => py.FS.syncfs(load, (error) => {
    // Private windows may refuse storage. Roarly still works, until the tab closes.
    if (error) console.warn("Roarly could not use this browser's storage", error);
    done();
  }));

async function boot() {
  const py = await loadPyodide({ indexURL: PYODIDE });
  const quiet = { messageCallback() {} };
  const [source, python] = await Promise.all([
    fetch("/engine/source.json").then((r) => r.json()),
    fetch("/engine/boot.py").then((r) => r.text()),
    py.loadPackage(["fastapi", "pydantic", "lxml", "pillow", "beautifulsoup4", "numpy"], quiet),
    py.loadPackage(WHEELS.map((wheel) => new URL(wheel, location.href).href), quiet),
  ]);
  for (const [path, text] of Object.entries(source)) {
    py.FS.mkdirTree("/app/" + path.slice(0, path.lastIndexOf("/")));
    py.FS.writeFile("/app/" + path, text);
  }
  py.FS.mkdirTree("/app/outputs");
  py.FS.mount(py.FS.filesystems.IDBFS, {}, "/app/outputs");
  await save(py, true);
  py.globals.set("tell", (documents) => postMessage({ documents }));
  py.globals.set("convert", convert);
  await py.runPythonAsync(python);
  await py.globals.get("start")();
  return py;
}

const engine = boot();
engine.then(() => postMessage({ state: "ready" }), (error) => {
  console.error(error);
  postMessage({ state: "failed" });
});

// One request at a time, and a waiting document only when no request is.
const requests = [];
let working = false;

onmessage = ({ data }) => {
  requests.push(data);
  if (!working) work();
};

async function work() {
  working = true;
  try {
    const py = await engine;
    while (true) {
      const next = requests.shift();
      if (next) {
        const body = py.toPy(new Uint8Array(next.body ?? 0));
        const bytes = body.tobytes();
        const answer = await py.globals.get("call")(next.method, next.path, next.query, py.toPy(next.headers), bytes);
        const [status, headers, reply] = answer.toJs();
        for (const proxy of [body, bytes, answer]) proxy?.destroy?.();
        // Saved before it is answered, so "done" on screen means kept.
        await save(py, false);
        postMessage({ id: next.id, status, headers, body: reply }, [reply.buffer]);
      } else if (py.runPython("len(later)")) {
        py.runPython("later.pop(0)()");
        await save(py, false);
        postMessage({ documents: null });
      } else break;
      // Room for messages that arrived meanwhile, before a long document starts.
      await new Promise((go) => setTimeout(go));
    }
  } catch (error) {
    // Out of memory, most likely. Python can't go on after that; a reload starts it afresh.
    console.error(error);
    postMessage({ state: "failed" });
  }
  working = false;
}
