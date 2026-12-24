import { Pwa } from "../components/pwa/Pwa";
import type { Viewport } from "next";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "../context/Providers";
import "./globals.css";
import "./marketplace.css";

export const viewport: Viewport = { themeColor: "#0c0c10" };
export const metadata: Metadata = {
  title: "Loja do Conde",
  description: "E-commerce de roupas, perfumes e acessorios.",
  appleWebApp: {
    capable: true,
    title: "Loja do Conde",
    statusBarStyle: "default",
  },
  icons: { apple: "/icon-192.png" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <Providers>
          {children}
          <Pwa />
        </Providers>
      </body>
    </html>
  );
}
