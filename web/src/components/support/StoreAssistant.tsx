"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { api, ApiProduct } from "../../lib/api";
import { initialProducts } from "../../data/mockProducts";
import { Icon } from "../ui/Icon";

type Message = {
  id: number;
  role: "assistant" | "customer";
  text: string;
  link?: { href: string; label: string };
};

const quickQuestions = [
  "Como funciona o Provador Virtual?",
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

export function StoreAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [providerLabel, setProviderLabel] = useState("Assistente do Conde");
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 0,
      role: "assistant",
      text: "Olá! Sou o assistente da Loja do Conde. Posso tirar dúvidas sobre produtos, Provador Virtual, retirada e pedidos.",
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
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        launcherRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [open]);

  const close = () => {
    setOpen(false);
    launcherRef.current?.focus();
  };

  async function localAnswer(
    question: string,
  ): Promise<Omit<Message, "id" | "role">> {
    const text = question
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

    if (/provador|provar|virtual|foto|camera|intima|lingerie|cueca|calcinha|biquini/.test(text)) {
      return {
        text: "No Provador Virtual IA você escolhe uma peça de roupa externa, tira uma foto ou envia da galeria e vê como fica em você. Por segurança jurídica, peças íntimas, lingerie e moda praia são bloqueadas automaticamente.",
        link: { href: "/provador", label: "Abrir Provador Virtual IA" },
      };
    }

    if (
      /pedido|acompan|rastre|compra/.test(text) &&
      !/retir|entreg|frete|pagar|pagamento/.test(text)
    ) {
      return {
        text: "Você pode acompanhar o status da sua compra na página Meus pedidos, usando o dispositivo em que fez o pedido.",
        link: { href: "/pedidos", label: "Acompanhar meus pedidos" },
      };
    }

    if (/retir|entreg|frete|cep|endereco/.test(text)) {
      return {
        text: "No momento, trabalhamos com retirada grátis na loja, com acompanhamento pelo site.",
        link: { href: "/checkout", label: "Ver meu carrinho" },
      };
    }

    if (/paga|pagar|pix|cartao|boleto|parcel/.test(text)) {
      return {
        text: "As opções de pagamento aparecem ao finalizar no checkout. Nunca envie dados de cartão por este chat.",
        link: { href: "/checkout", label: "Ir para o checkout" },
      };
    }

    if (/whatsapp|atendente|humano|contato|dono/.test(text)) {
      return {
        text: whatsappEnabled
          ? "Você pode falar com nossa equipe no WhatsApp pelo link abaixo."
          : "O WhatsApp ainda não está ativado. Por aqui ajudo com produtos, Provador Virtual, retirada e pedidos.",
      };
    }

    if (/perfume|fragranc/.test(text)) {
      return {
        text: "Temos uma seção dedicada de perfumaria com fragrâncias marcantes e kits presenteáveis.",
        link: { href: "/perfumes", label: "Ver perfumes" },
      };
    }

    if (/acessorio|bolsa|oculos/.test(text)) {
      return {
        text: "Confira bolsas estruturadas, óculos e acessórios na nossa seção exclusiva.",
        link: { href: "/acessorios", label: "Ver acessórios" },
      };
    }

    if (/oferta|desconto|promoc/.test(text)) {
      return {
        text: "Veja todos os produtos com desconto ativo na página de Ofertas do dia.",
        link: { href: "/ofertas", label: "Ver ofertas" },
      };
    }

    if (/produto|camisa|roupa|vestido|moda|tamanho|estoque|preco|valor|catalogo/.test(text)) {
      try {
        const products = await api<ApiProduct[]>("/products?page_size=24");
        const available = (products || [])
          .filter((p) => (p.Variants || []).some((v) => v.Stock > 0))
          .slice(0, 4);
        if (available.length > 0) {
          return {
            text:
              "Algumas opções disponíveis agora:\n\n" +
              available
                .map(
                  (p) =>
                    `• ${p.Name} — ${money.format((p.PromotionalCents || p.PriceCents) / 100)}`,
                )
                .join("\n"),
            link: { href: "/catalogo", label: "Explorar catálogo completo" },
          };
        }
      } catch {
        // Fallback para catálogo de demonstração
      }

      const sample = initialProducts.slice(0, 4);
      return {
        text:
          "Algumas opções em destaque:\n\n" +
          sample
            .map(
              (p) =>
                `• ${p.name} — ${money.format(p.promotionalPrice ?? p.price)}`,
            )
            .join("\n"),
        link: { href: "/catalogo", label: "Ver catálogo completo" },
      };
    }

    return {
      text: "Posso ajudar com dúvidas sobre produtos, Provador Virtual IA, ofertas, retirada e pedidos. Escolha um atalho abaixo ou escreva sua dúvida.",
      link: { href: "/catalogo", label: "Abrir catálogo" },
    };
  }

  async function answer(
    question: string,
    history: Message[],
  ): Promise<Omit<Message, "id" | "role">> {
    // Tenta primeiro o backend do assistente (pronto para plugar no Muse)
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: question,
          history: history.slice(-6).map((m) => ({
            role: m.role,
            text: m.text,
          })),
        }),
      });
      if (res.ok) {
        const body = await res.json();
        if (body?.data?.provider === "muse" && body?.data?.reply) {
          setProviderLabel("Assistente Conde · Muse");
          return {
            text: body.data.reply,
            link: body.data.link,
          };
        }
      }
    } catch {
      // Silencioso: usa respostas locais
    }
    return localAnswer(question);
  }

  async function send(question: string) {
    const value = question.trim();
    if (!value || sending.current) return;
    sending.current = true;
    setBusy(true);
    setInput("");
    const customerMsg: Message = {
      id: sequence.current++,
      role: "customer",
      text: value.slice(0, 500),
    };
    const nextHistory = [...messages, customerMsg];
    setMessages(nextHistory);

    try {
      const result = await answer(value, nextHistory);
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
          text: "Não consegui responder agora. Tente novamente em instantes.",
          link: { href: "/catalogo", label: "Abrir catálogo" },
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
    <div className="support-widget conde-assistant-widget">
      {open && (
        <section
          className="support-panel conde-assistant-panel"
          id="store-support"
          role="dialog"
          aria-modal="false"
          aria-label="Assistente do Conde"
        >
          <header className="support-header conde-assistant-header">
            <span className="support-avatar conde-assistant-avatar">
              <Icon name="crown" width="20" height="20" />
            </span>
            <div>
              <strong>{providerLabel}</strong>
              <span>Atendimento discreto · Loja do Conde</span>
            </div>
            <button onClick={close} aria-label="Fechar atendimento">
              <Icon name="close" width="18" height="18" />
            </button>
          </header>

          <div
            className="support-messages"
            ref={listRef}
            role="log"
            aria-live="polite"
            aria-relevant="additions"
          >
            <span className="support-date">Dúvidas rápidas</span>
            {messages.map((m) => (
              <div className={`support-message ${m.role}`} key={m.id}>
                <span>{m.role === "assistant" ? "CONDE" : "VOCÊ"}</span>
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
                Consultando…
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
              placeholder="Pergunte ao Conde…"
              aria-label="Sua pergunta"
              maxLength={500}
              autoComplete="off"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Enviar pergunta"
            >
              <Icon name="arrow" width="18" height="18" />
            </button>
          </form>

          {whatsappEnabled && (
            <div className="support-whatsapp">
              <a
                href={`https://wa.me/${phone}?text=${encodeURIComponent("Olá! Vim pelo assistente da Loja do Conde.")}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Continuar no WhatsApp
                <Icon name="arrow" width="14" height="14" />
              </a>
            </div>
          )}
        </section>
      )}

      <button
        ref={launcherRef}
        className={`conde-assistant-launcher${open ? " is-open" : ""}`}
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
        aria-controls="store-support"
        aria-label={open ? "Fechar assistente do Conde" : "Abrir assistente do Conde"}
        title="Assistente do Conde"
      >
        <Icon name={open ? "close" : "crown"} width="20" height="20" />
      </button>
    </div>
  );
}
