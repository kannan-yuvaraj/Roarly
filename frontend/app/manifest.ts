import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Roarly",
    short_name: "Roarly",
    description: "Turn any PDF into a document everyone can read.",
    start_url: "/",
    display: "standalone",
    background_color: "#bdd2d8",
    theme_color: "#bdd2d8",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
