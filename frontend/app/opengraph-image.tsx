import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Roarly. Turn a PDF into something everyone can read. A paper lion holding a page.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const lion = await readFile(join(process.cwd(), "app/icon.svg"), "base64");
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#bdd2d8", color: "#17262b" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- next/og renders plain img only */}
        <img src={`data:image/svg+xml;base64,${lion}`} width={560} height={560} alt="" style={{ position: "absolute", right: -40, top: 60 }} />
        <svg width="1200" height="630" viewBox="0 0 1200 630" style={{ position: "absolute", inset: 0 }}>
          <path d="M0 560l390 22 330-30 480 26v52H0z" fill="#fff" />
        </svg>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 80px 60px", width: 740 }}>
          <div style={{ fontSize: 44, fontWeight: 700 }}>Roarly</div>
          <div style={{ fontSize: 78, fontWeight: 700, lineHeight: 1.04, letterSpacing: -2, marginTop: 20 }}>Turn a PDF into something everyone can read.</div>
        </div>
      </div>
    ),
    size
  );
}
