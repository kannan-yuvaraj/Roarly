// Hands every /api/ request to the open Roarly tab that runs the engine
// (lib/engine.ts), so the rest of the site can treat it as a server.
addEventListener("install", () => skipWaiting());
addEventListener("activate", (event) => event.waitUntil(clients.claim()));
addEventListener("message", (event) => event.data === "claim" && event.waitUntil(clients.claim()));

addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin === location.origin && url.pathname.startsWith("/api/")) event.respondWith(ask(event.request, url));
});

async function ask(request, url) {
  const message = {
    // An offer can arrive twice; a tab takes each key once.
    key: crypto.randomUUID(),
    method: request.method,
    path: decodeURIComponent(url.pathname),
    query: url.search.slice(1),
    headers: [...request.headers],
    body: ["GET", "HEAD"].includes(request.method) ? null : await request.blob(),
  };
  return new Promise((resolve) => {
    let taken = false;
    // Repeated until a tab takes it: the one with the engine may be just closing or opening.
    const offer = async () => {
      if (taken) return;
      for (const client of await clients.matchAll({ type: "window" })) {
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = ({ data }) => {
          if (data === "taken") taken = true;
          else resolve(new Response(data.status === 204 ? null : data.body, { status: data.status, headers: data.headers }));
        };
        client.postMessage(message, [port2]);
      }
      setTimeout(offer, 500);
    };
    offer();
  });
}
