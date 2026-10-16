"use client";
import { useEffect, useState } from "react";
type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
export function Pwa() {
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [ios, setIos] = useState(false);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    let alive = true;
    setIos(
      /iPhone|iPad|iPod/.test(navigator.userAgent) &&
        !matchMedia("(display-mode: standalone)").matches,
    );
    setOffline(!navigator.onLine);
    const prompt = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallEvent);
    };
    const network = () => setOffline(!navigator.onLine);
    const installed = () => {
      setInstall(null);
      setIos(false);
    };
    window.addEventListener("beforeinstallprompt", prompt);
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    window.addEventListener("appinstalled", installed);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .then((r) => {
          if (!alive) return;
          if (r.waiting) setWaiting(r.waiting);
          r.addEventListener("updatefound", () => {
            r.installing?.addEventListener("statechange", () => {
              if (alive && r.waiting && navigator.serviceWorker.controller)
                setWaiting(r.waiting);
            });
          });
        })
        .catch(() => {});
    return () => {
      alive = false;
      window.removeEventListener("beforeinstallprompt", prompt);
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);
  return (
    <>
      {offline && (
        <p className="pwa-notice" role="status">
          Sem conexão. Reconecte para finalizar compras.
        </p>
      )}
      {install && (
        <button
          className="button pwa-install"
          onClick={async () => {
            await install.prompt();
            await install.userChoice;
            setInstall(null);
          }}
        >
          Instalar loja
        </button>
      )}
      {ios && (
        <p className="pwa-notice">
          Para instalar no iPhone: Compartilhar → Adicionar à Tela de Início.
        </p>
      )}
      {waiting && (
        <button
          className="button pwa-install"
          onClick={() => {
            navigator.serviceWorker.addEventListener(
              "controllerchange",
              () => location.reload(),
              { once: true },
            );
            waiting.postMessage({ type: "ACTIVATE_UPDATE" });
          }}
        >
          Atualização disponível · atualizar
        </button>
      )}
    </>
  );
}
