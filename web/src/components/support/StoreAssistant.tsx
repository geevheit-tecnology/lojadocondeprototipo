"use client";
import { FormEvent, useEffect, useRef, useState } from "react";
import { api, ApiProduct } from "../../lib/api";
import { Icon } from "../ui/Icon";
type Message = {
  id: number;
  role: "assistant" | "customer";
  text: string;
  link?: { href: string; label: string };
};
const quickQuestions = [
  "Quais produtos vocês têm?",
  "Como retiro meu pedido?",
  "Como acompanho minha compra?",
];
const money = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
const phone = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(
  /\D/g,
  "",
);
const whatsappEnabled =
  process.env.NEXT_PUBLIC_WHATSAPP_ENABLED === "true" &&
  /^\d{10,15}$/.test(phone);
function WhatsAppIcon() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M27 15.5a11.5 11.5 0 0 1-17.1 10L4 27l1.5-5.7A11.5 11.5 0 1 1 27 15.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="m11 9 2 4-1.5 1.5a10 10 0 0 0 6 5l1.5-2 4 2c-1 5-5 4-9 1s-7-8-3-11Z"
        fill="currentColor"
      />
    </svg>
  );
}
export function StoreAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 0,
      role: "assistant",
      text: "Olá! Bem-vindo à Loja do Conde. Posso ajudar com produtos, retirada e acompanhamento de pedidos. Como posso ajudar?",
    },
  ]);
  const inputRef = useRef<HTMLInputElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const sequence = useRef(1);
  const sending = useRef(false);
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);
  useEffect(() => {
    listRef.current?.scrollTo({
      top: listRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, busy, open]);
  useEffect(() => {
    if (!open) return;
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        launcherRef.current?.focus();
      }
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [open]);
  const close = () => {
    setOpen(false);
    launcherRef.current?.focus();
  };
  async function answer(
    question: string,
  ): Promise<Omit<Message, "id" | "role">> {
    const text = question
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    if (
      /pedido|acompan|rastre|compra/.test(text) &&
      !/retir|entreg|frete|pagar|pagamento/.test(text)
    )
      return {
        text: "Você pode consultar o status em Meus pedidos, no dispositivo em que fez a compra. A loja atualiza o acompanhamento por lá.",
        link: { href: "/pedidos", label: "Acompanhar meus pedidos" },
      };
    if (/retir|entreg|frete|cep|endereco/.test(text))
      return {
        text: "No momento, a opção disponível é retirada na loja, sem custo de frete. A entrega ainda não está disponível no checkout.",
        link: { href: "/checkout", label: "Conferir meu carrinho" },
      };
    if (/paga|pagar|pix|cartao|boleto/.test(text))
      return {
        text: "As opções de pagamento disponíveis aparecem ao finalizar seu pedido. O pagamento só é confirmado após a aprovação do provedor. Não envie dados de cartão por aqui.",
        link: { href: "/checkout", label: "Ir para o checkout" },
      };
    if (/whatsapp|atendente|humano|contato|dono/.test(text))
      return {
        text: whatsappEnabled
          ? "Você pode continuar o atendimento no WhatsApp pelo botão abaixo."
          : "O contato pelo WhatsApp ainda não está disponível. Por aqui, posso ajudar com informações sobre produtos, retirada e acompanhamento de pedidos.",
      };
    if (
      /produto|perfume|camisa|roupa|tamanho|estoque|preco|valor|oferta|desconto|tem|catalogo/.test(
        text,
      )
    ) {
      const query = /perfume/.test(text)
        ? "perfume"
        : /camisa/.test(text)
          ? "camisa"
          : "";
      const products = await api<ApiProduct[]>(
        `/products?page_size=24${query ? `&q=${query}` : ""}`,
      );
      const available = (products || [])
        .filter(
          (p) =>
            (p.Variants || []).some((v) => v.Stock > 0) &&
            (!/oferta|desconto/.test(text) || Boolean(p.PromotionalCents)),
        )
        .slice(0, 4);
      if (!available.length)
        return {
          text: "Não encontrei produtos disponíveis para essa consulta agora. Você pode explorar outras opções no catálogo.",
          link: { href: "/#catalogo", label: "Explorar o catálogo" },
        };
      return {
        text:
          "Encontrei estas opções no catálogo:\n\n" +
          available
            .map(
              (p) =>
                `${p.Name} — ${money.format((p.PromotionalCents || p.PriceCents) / 100)}`,
            )
            .join("\n") +
          "\n\nConfira as variações, preços e disponibilidade na loja antes de finalizar.",
        link: {
          href: `/${query ? `?q=${query}` : ""}#catalogo`,
          label: "Ver produtos na loja",
        },
      };
    }
    return {
      text: "Posso ajudar com produtos, preços do catálogo, retirada e acompanhamento de pedidos. Escolha uma das perguntas acima ou me diga o que procura.",
    };
  }
  async function send(question: string) {
    const value = question.trim();
    if (!value || sending.current) return;
    sending.current = true;
    setBusy(true);
    setInput("");
    setMessages((m) => [
      ...m,
      { id: sequence.current++, role: "customer", text: value.slice(0, 500) },
    ]);
    try {
      const result = await answer(value);
      setMessages((m) => [
        ...m,
        { id: sequence.current++, role: "assistant", ...result },
      ]);
    } catch {
      setMessages((m) => [
        ...m,
        {
          id: sequence.current++,
          role: "assistant",
          text: "Não consegui consultar o catálogo agora. Tente novamente em instantes ou visite a loja.",
          link: { href: "/#catalogo", label: "Abrir o catálogo" },
        },
      ]);
    } finally {
      sending.current = false;
      setBusy(false);
      inputRef.current?.focus();
    }
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }
  return (
    <div className="support-widget">
      {open && (
        <section
          className="support-panel"
          id="store-support"
          role="dialog"
          aria-modal="false"
          aria-label="Atendimento da Loja do Conde"
        >
          <header className="support-header">
            <span className="support-avatar">
              <Icon name="crown" width="24" height="24" />
            </span>
            <div>
              <strong>Atendimento do Conde</strong>
              <span>Assistente da loja · respostas rápidas</span>
            </div>
            <button onClick={close} aria-label="Fechar atendimento">
              <Icon name="close" width="19" height="19" />
            </button>
          </header>
          <div
            className="support-messages"
            ref={listRef}
            role="log"
            aria-live="polite"
            aria-relevant="additions"
          >
            <span className="support-date">
              Vamos encontrar sua próxima escolha
            </span>
            {messages.map((m) => (
              <div className={`support-message ${m.role}`} key={m.id}>
                <span>{m.role === "assistant" ? "LOJA DO CONDE" : "VOCÊ"}</span>
                <p>{m.text}</p>
                {m.link && (
                  <a href={m.link.href}>
                    {m.link.label}
                    <Icon name="arrow" width="14" height="14" />
                  </a>
                )}
              </div>
            ))}
            {busy && (
              <p className="support-typing" role="status">
                Consultando o catálogo…
              </p>
            )}
          </div>
          <div className="support-questions">
            {quickQuestions.map((q) => (
              <button key={q} disabled={busy} onClick={() => send(q)}>
                {q}
              </button>
            ))}
          </div>
          <form className="support-form" onSubmit={submit}>
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Escreva sua pergunta…"
              aria-label="Sua pergunta"
              maxLength={500}
              autoComplete="off"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Enviar pergunta"
            >
              <Icon name="arrow" width="19" height="19" />
            </button>
          </form>
          <div className="support-whatsapp">
            {whatsappEnabled ? (
              <a
                href={`https://wa.me/${phone}?text=${encodeURIComponent("Olá! Gostaria de tirar uma dúvida sobre a Loja do Conde.")}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <WhatsAppIcon />
                Continuar no WhatsApp
                <Icon name="arrow" width="14" height="14" />
              </a>
            ) : (
              <span>
                <WhatsAppIcon />
                WhatsApp ainda não ativado
              </span>
            )}
            <small>Respostas básicas automáticas · IA ainda não ativada</small>
          </div>
        </section>
      )}
      <button
        ref={launcherRef}
        className={`support-launcher${open ? " is-open" : ""}`}
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
        aria-controls="store-support"
        aria-label={
          open ? "Recolher atendimento" : "Abrir atendimento e WhatsApp"
        }
      >
        {open ? <Icon name="close" /> : <WhatsAppIcon />}
        {!open && (
          <span>
            <strong>Precisa de ajuda?</strong>
            <small>Pergunte por aqui</small>
          </span>
        )}
      </button>
    </div>
  );
}
