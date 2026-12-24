import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Loja do Conde",
    short_name: "Conde",
    description: "Sua loja de roupas, perfumes e acessórios",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0c0c10",
    theme_color: "#0c0c10",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
