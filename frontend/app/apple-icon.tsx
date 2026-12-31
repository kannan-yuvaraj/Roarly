import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// The icon.svg mark as a PNG, for the browsers that will not take an SVG icon.
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#bdd2d8" }}>
        <svg width="150" height="150" viewBox="0 0 32 32"><path fill="#ffb52e" d="M16.4.6l2.7 3.6 4.6-2 .7 4.5 4.9.6-1.5 4.4 4 2.7-3.7 3 2.2 4.3-4.6 1 .2 4.8-4.6-.9-1.8 4.4-3.6-2.9-3.9 2.8-1.6-4.3-4.8.7.6-4.7-4.4-1.6 2.5-4L.7 13.7l4.1-2.4-1-4.6 4.7-.2.9-4.6 4.2 2.2z"/><path fill="#fff" d="M9.3 11.2l6.9-2.4 6.6 2.6 1 7.4-7.6 6.3-7.9-6.1z"/><g fill="#17262b"><circle cx="12.7" cy="14.6" r="1.25"/><circle cx="19.4" cy="14.6" r="1.25"/><path d="M13.9 17.1h4.4L16.1 19.4z"/><ellipse cx="16.1" cy="21.5" rx="2.3" ry="1.5"/></g></svg>
      </div>
    ),
    size
  );
}
