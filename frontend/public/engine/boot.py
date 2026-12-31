"""Roarly's own API, run inside a visitor's browser (docs/DEPLOYMENT.md).

Nothing in src/ knows about this. What a browser cannot give Python (threads,
the scan readers, a local AI model) is replaced here before the API loads.
"""
import json
import os
import sys
import threading
import types
from pathlib import Path

import anyio.to_thread
import fitz

os.environ.update(RAWRS_LEARNING_SNAPSHOT="off", RAWRS_PDF_EXPORT="off", RAWRS_OCR_REREAD="off", LOGURU_LEVEL="WARNING")
os.chdir("/app")
sys.path.insert(0, "/app")

SCAN = (
    "This PDF is a scan, which means its pages are photographs. "
    "Roarly can't read those inside a web browser yet. Its full version, run on your own computer, can."
)
CLOSED = "The page was closed while Roarly was still working on this one. Add the PDF again to start over."


def _absent(*_args, **_kwargs):
    raise RuntimeError(SCAN)


for _name, _parts in {
    "src.ocr.docling_config": ["build_converter"],
    "src.ocr.surya_config": ["build_recognition_predictor", "render_page_to_image"],
}.items():
    _module = types.ModuleType(_name)
    for _part in _parts:
        setattr(_module, _part, _absent)
    sys.modules[_name] = _module


class _Pandoc(types.ModuleType):
    """The e-book converter. The real one is loaded by worker.js, which cannot
    answer in the middle of a Python call: the first try notes what is needed,
    worker.js converts it, and the second try finds it done."""

    wanted = done = None

    def get_pandoc_path(self):
        raise OSError("pandoc is only used for e-books here")

    def convert_file(self, source, to, format, outputfile, extra_args):
        inputs = {Path(source).name: Path(source).read_bytes()}
        options = {"from": format, "to": to, "input-files": list(inputs), "output-file": Path(outputfile).name}
        metadata = options["metadata"] = {}
        for argument in extra_args:
            name, _, value = argument.lstrip("-").partition("=")
            if name == "lua-filter":
                inputs[Path(value).name] = Path(value).read_bytes()
                options["filters"] = [Path(value).name]
            elif name == "metadata":
                key, _, text = value.partition(":")
                metadata[key] = text
            elif name == "mathml":
                options["html-math-method"] = {"method": "mathml"}
            else:
                options[name] = int(value)
        if self.done is None:
            self.wanted = (json.dumps(options), inputs)
            raise RuntimeError("waiting for pandoc")
        Path(outputfile).write_bytes(self.done)


pandoc = sys.modules["pypandoc"] = _Pandoc("pypandoc")


async def _run_here(func, *args, **_kwargs):
    return func(*args)


anyio.to_thread.run_sync = _run_here

#: Work the API meant to start on a thread; worker.js runs it once the reply is out.
later = []


class _Later:
    def __init__(self, target, args=(), kwargs=None, **_ignored):
        self._work = lambda: target(*args, **(kwargs or {}))

    def start(self):
        later.append(self._work)


import src.ai.registry as registry  # noqa: E402
import src.api.jobs as jobs  # noqa: E402

registry._candidate_providers = lambda: []
jobs.threading = types.SimpleNamespace(Thread=_Later, Lock=threading.Lock, Semaphore=threading.Semaphore)

from src.api.main import _lifespan, app  # noqa: E402
from src.api.routes import _to_summary  # noqa: E402


def documents():
    return json.dumps([_to_summary(job).model_dump(mode="json") for job in jobs.list_jobs()])


_run_pipeline, _record_stage = jobs.run_pipeline, jobs.record_stage_complete


def _run_without_scans(pdf_path, **kwargs):
    tell(documents())  # noqa: F821  (given by worker.js)
    with fitz.open(pdf_path) as pdf:
        if kwargs.get("mmd_path") is None and not any(page.get_text().strip() for page in pdf):
            raise RuntimeError(SCAN)
    return _run_pipeline(pdf_path, **{**kwargs, "enable_ocr": False})


def _record_and_tell(job_id, stage):
    _record_stage(job_id, stage)
    tell(documents())  # noqa: F821


jobs.run_pipeline, jobs.record_stage_complete = _run_without_scans, _record_and_tell


async def start():
    await _lifespan(app).__aenter__()
    for job in jobs.list_jobs():
        if (job.error_message or "").startswith("Server restarted"):
            job.error_message = CLOSED


async def call(method, path, query, headers, body):
    """One request, and once more when an e-book needed the converter."""
    pandoc.wanted = pandoc.done = None
    answer = await _call(method, path, query, headers, body)
    if pandoc.wanted:
        options, inputs = pandoc.wanted
        try:
            pandoc.done = (await convert(options, inputs)).to_bytes()  # noqa: F821  (given by worker.js)
        except Exception as exc:  # offline, most likely; the first answer says it failed
            print(f"E-book converter: {exc}")
        else:
            answer = await _call(method, path, query, headers, body)
    return answer


async def _call(method, path, query, headers, body):
    """One HTTP request, handed straight to the FastAPI app."""
    status, reply_headers, reply, asked = 500, [], bytearray(), False

    async def receive():
        nonlocal asked
        if asked:
            return {"type": "http.disconnect"}
        asked = True
        return {"type": "http.request", "body": body, "more_body": False}

    async def send(message):
        nonlocal status, reply_headers
        if message["type"] == "http.response.start":
            status = message["status"]
            reply_headers = [[k.decode("latin1"), v.decode("latin1")] for k, v in message["headers"]]
        else:
            reply.extend(message.get("body", b""))

    scope = {
        "type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1", "scheme": "https",
        "method": method, "path": path, "raw_path": path.encode(), "root_path": "", "query_string": query.encode(),
        "headers": [(k.lower().encode("latin1"), v.encode("latin1")) for k, v in headers],
        "client": ("browser", 0), "server": ("browser", 443),
    }
    try:
        await app(scope, receive, send)
    except Exception as exc:  # Starlette re-raises after answering 500
        print(f"{method} {path}: {exc!r}")
    return status, reply_headers, bytes(reply)
