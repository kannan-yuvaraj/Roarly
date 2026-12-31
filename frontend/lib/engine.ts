/**
 * The in-browser version of Roarly's server.
 *
 * On the public site there is no server: the same Python runs in a worker
 * inside the visitor's browser (public/engine), and their documents are kept
 * in that browser's storage. A service worker (public/sw.js) catches every
 * /api/ request and hands it to the one tab that runs the engine, so nothing
 * else on the site needs to know.
 */

export const IN_BROWSER = process.env.NEXT_PUBLIC_IN_BROWSER === "1";

export type EngineState = "off" | "starting" | "ready" | "working" | "failed";
interface Asked { key: string; method: string; path: string; query: string; headers: [string, string][]; body: Blob | null }
interface Answer { status: number; headers: [string, string][]; body: BodyInit | null }

let state: EngineState = "off";
const listeners = new Set<() => void>();
export const engineState = () => state;
export function onEngineState(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
function setState(next: EngineState) {
  state = next;
  listeners.forEach((listener) => listener());
}

const json = (status: number, body: unknown): Answer => ({ status, headers: [["content-type", "application/json"]], body: JSON.stringify(body) });
export const CANT_START = "Roarly couldn't start in this browser. Reload the page, or open it in an up-to-date Chrome, Edge, Firefox or Safari.";
const NOT_STARTED = json(503, { detail: CANT_START });

let worker: Worker | null = null;
let count = 0;
const waiting = new Map<number, { asked: Asked; reply: (answer: Answer) => void }>();
const taken = new Set<string>();
/** What the engine last said about every document. It can't answer while it works on one. */
let documents: { job_id: string }[] | null = null;

/** The list or one document's progress, from the last report, while the engine is busy. */
export function answerWhileBusy(method: string, path: string, known: { job_id: string }[] | null): Answer | null {
  if (!known || method !== "GET") return null;
  if (path === "/api/documents") return json(200, known);
  const one = known.find((job) => path === `/api/documents/${job.job_id}`);
  return one ? json(200, one) : null;
}

function run() {
  setState("starting");
  worker = new Worker("/engine/worker.js");
  const fail = () => {
    setState("failed");
    waiting.forEach(({ reply }) => reply(NOT_STARTED));
    waiting.clear();
  };
  worker.onerror = fail;
  worker.onmessage = ({ data }) => {
    if (data.state === "failed") fail();
    else if (data.state) setState("ready");
    else if ("documents" in data) {
      documents = data.documents && JSON.parse(data.documents);
      setState(documents ? "working" : "ready");
      // Questions about progress that arrived just before the work began.
      waiting.forEach(({ asked, reply }, id) => {
        const known = answerWhileBusy(asked.method, asked.path, documents);
        if (known && waiting.delete(id)) reply(known);
      });
    } else {
      waiting.get(data.id)?.reply(data);
      waiting.delete(data.id);
    }
  };
}

async function answer(asked: Asked): Promise<Answer> {
  if (state === "failed") return NOT_STARTED;
  const known = answerWhileBusy(asked.method, asked.path, documents);
  if (known) return known;
  const body = (await asked.body?.arrayBuffer()) ?? null;
  return new Promise((resolve) => {
    const id = ++count;
    waiting.set(id, { asked, reply: resolve });
    worker!.postMessage({ ...asked, id, body }, body ? [body] : []);
  });
}

/** Save a file the engine made: browsers don't show service workers a link marked "download". */
async function download(event: MouseEvent) {
  const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href^="/api/"]');
  if (!link) return;
  event.preventDefault();
  await saveFile(link.getAttribute("href")!);
}

export async function saveFile(url: string) {
  const response = await fetch(url);
  if (!response.ok) return;
  const name = response.headers.get("content-disposition")?.match(/filename\*=utf-8''([^;]+)|filename="([^"]+)"/i);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(await response.blob());
  link.download = name ? decodeURIComponent(name[1] ?? name[2]) : url.split("/").pop()!;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

let started: Promise<void> | null = null;

/** Resolves once requests reach the engine. It loads on the first call, not with the page. */
export function engineReady(): Promise<void> {
  if (!IN_BROWSER || typeof window === "undefined") return Promise.resolve();
  // Private windows and the browsers inside chat apps may refuse service workers.
  return (started ??= start().catch((error) => {
    setState("failed");
    throw error;
  }));
}

async function start() {
  const { serviceWorker, locks } = navigator;
  if (!serviceWorker || !locks) throw new Error("This browser is missing what Roarly needs");
  serviceWorker.addEventListener("message", ({ data, ports }) => {
    if (!worker) return; // another tab runs the engine
    ports[0].postMessage("taken");
    if (taken.has(data.key)) return;
    taken.add(data.key);
    answer(data).then((reply) => ports[0].postMessage(reply));
  });
  serviceWorker.startMessages();
  document.addEventListener("click", download);
  window.addEventListener("beforeunload", (event) => state === "working" && event.preventDefault());

  await serviceWorker.register("/sw.js");
  const registration = await serviceWorker.ready;
  if (!serviceWorker.controller) {
    const controlled = new Promise((go) => serviceWorker.addEventListener("controllerchange", go, { once: true }));
    registration.active!.postMessage("claim");
    await controlled;
  }
  // One engine for all open tabs, or they would overwrite each other's documents.
  // The next tab in line takes over when this one closes.
  void locks.request("roarly-engine", () => {
    run();
    return new Promise(() => undefined);
  });
  void navigator.storage?.persist?.();
}
