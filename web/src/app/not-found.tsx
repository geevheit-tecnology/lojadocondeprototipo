"use client";

import { usePreferences } from "../context/PreferencesContext";

export default function NotFoundPage() {
  const { lang } = usePreferences();
  const isEn = lang === "en";

  return (
    <main className="notfound-blank" aria-label="404">
      <div className="notfound-blank-inner">
        <img
          src="/images/panda-confused.jpg"
          alt={isEn ? "Confused panda" : "Panda com cara de ué"}
          className="notfound-panda"
        />
        <h1>{isEn ? "Huh?" : "Ué?"}</h1>
        <p>
          {isEn
            ? "There's nothing here."
            : "Não tem nada por aqui."}
        </p>
        <a href="/" className="notfound-blank-link">
          {isEn ? "Go back" : "Voltar"}
        </a>
      </div>
    </main>
  );
}
