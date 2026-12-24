"use client";

import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";

export type ThemeMode = "light" | "dark";
export type Locale = "pt-BR" | "en";

const STORAGE_THEME_KEY = "@lojadoconde:theme";
const STORAGE_LANG_KEY = "@lojadoconde:lang";

const translations = {
  "pt-BR": {
    announcement:
      "Marketplace Loja do Conde · Moda, Perfumes e Acessórios com Retirada Grátis",
    trackOrder: "Acompanhe seu pedido",
    searchPlaceholder: "O que você procura hoje?",
    helloVisitor: "Olá, visitante",
    myAccount: "Minha conta",
    signInRegister: "Entrar / Cadastrar",
    track: "Acompanhar",
    myOrders: "Meus pedidos",
    yourPicks: "Suas escolhas",
    cart: "Carrinho",
    departments: "Departamentos",
    allProducts: "Todos os produtos",
    fashion: "Moda & estilo",
    perfumes: "Perfumes",
    accessories: "Acessórios",
    offers: "Ofertas",
    virtualTryOn: "Provador Virtual IA",
    pickupLabel: "Compre online, retire na loja",
    darkMode: "Escuro",
    lightMode: "Claro",
    shortcutTryOnTitle: "Provador Virtual IA",
    shortcutTryOnSub: "Tire uma foto e veja o look",
    shortcutOffersTitle: "Ofertas do dia",
    shortcutOffersSub: "Descontos imperdíveis",
    shortcutFashionTitle: "Moda & estilo",
    shortcutFashionSub: "Camisas, vestidos e mais",
    shortcutPerfumesTitle: "Perfumaria",
    shortcutPerfumesSub: "Fragrâncias marcantes",
    shortcutPickupTitle: "Retirada grátis",
    shortcutPickupSub: "Acompanhe seu pedido",
    tryonBannerBadge: "Novo · Experiência 3D + IA",
    tryonBannerTitleA: "Experimente a roupa",
    tryonBannerTitleEm: "em você",
    tryonBannerTitleB: "antes de comprar",
    tryonBannerDesc:
      "Abra o Provador Virtual, tire uma foto com a câmera ou envie da galeria e veja a simulação realista com a peça escolhida.",
    tryonBannerBtn: "Abrir Provador Virtual",
    tryonBannerSafe: "Peças íntimas bloqueadas",
    footerAbout: "Boas escolhas fazem parte de você. Moda, perfumes e acessórios em um só lugar.",
    footerExplore: "Explore a loja",
    footerPurchases: "Suas compras",
    footerPolicy: "Política de frete",
    footerPickup: "Retirada grátis na loja",
    footerSignIn: "Entrar ou cadastrar",
    footerAdmin: "Área do lojista",
    footerCareTitle: "Uma experiência com cuidado",
    footerCareText:
      "Escolha com tranquilidade e acompanhe cada etapa do seu pedido.",
    trends: "Tendências",
    returnsPolicy: "Trocas e reembolso",
    installApp: "Instalar app da loja",
    iosInstallTip: "No iPhone: Compartilhar → Adicionar à Tela de Início.",
    offlineTip: "Sem conexão. Reconecte para finalizar compras.",
    updateReady: "Atualização disponível · atualizar",
    available: "Disponível",
    soldOut: "Esgotado",
    addBtn: "Adicionar",
    addedBtn: "Adicionado",
    freePickupBadge: "Retirada grátis na loja",
    tryOnCardBtn: "Provar em mim (IA)",
    tryOnBlockedCard: "Provador bloqueado (peça íntima)",
    viewCart: "Ver carrinho",
    fullDesc: "Ver descrição completa",
    catalogEyebrow: "SELEÇÃO DO CONDE",
    catalogTitle: "Encontre seu próximo favorito",
    productSingular: "produto",
    productPlural: "produtos",
    tabAll: "Tudo para você",
    filterPlaceholder: "Encontre na seleção",
    sortName: "Ordenar: nome",
    sortPriceAsc: "Menor preço",
    sortPriceDesc: "Maior preço",
    discoverEyebrow: "UM UNIVERSO DE POSSIBILIDADES",
    discoverTitle: "O que combina com você?",
    discoverAll: "Ver todos os produtos",
    discoverLink: "Descobrir",
    editorialTitleA: "Boas escolhas.",
    editorialTitleEm: "Todos os dias.",
    editorialDesc:
      "Encontre seu estilo, descubra uma nova fragrância e dê um novo significado aos detalhes.",
    editorialBtn: "Ver catálogo completo",
    copyright: "Todos os direitos reservados.",
  },
  en: {
    announcement:
      "Loja do Conde Marketplace · Fashion, Fragrances & Accessories · Free Store Pickup",
    trackOrder: "Track your order",
    searchPlaceholder: "What are you looking for today?",
    helloVisitor: "Hello, guest",
    myAccount: "My account",
    signInRegister: "Sign in / Register",
    track: "Track",
    myOrders: "My orders",
    yourPicks: "Your picks",
    cart: "Cart",
    departments: "Departments",
    allProducts: "All products",
    fashion: "Fashion & style",
    perfumes: "Perfumes",
    accessories: "Accessories",
    offers: "Deals",
    virtualTryOn: "AI Virtual Try-On",
    pickupLabel: "Buy online, pick up in store",
    darkMode: "Dark",
    lightMode: "Light",
    shortcutTryOnTitle: "AI Virtual Try-On",
    shortcutTryOnSub: "Snap a photo & preview look",
    shortcutOffersTitle: "Daily deals",
    shortcutOffersSub: "Limited-time discounts",
    shortcutFashionTitle: "Fashion & style",
    shortcutFashionSub: "Shirts, dresses & more",
    shortcutPerfumesTitle: "Fragrances",
    shortcutPerfumesSub: "Signature scents",
    shortcutPickupTitle: "Free pickup",
    shortcutPickupSub: "Track your order live",
    tryonBannerBadge: "New · 3D + AI Experience",
    tryonBannerTitleA: "Try the outfit",
    tryonBannerTitleEm: "on yourself",
    tryonBannerTitleB: "before you buy",
    tryonBannerDesc:
      "Open the Virtual Fitting Room, take a photo or upload from your gallery, and preview the realistic AI look with your chosen piece.",
    tryonBannerBtn: "Open Virtual Try-On",
    tryonBannerSafe: "Intimate apparel blocked",
    footerAbout: "Good choices are part of you. Fashion, fragrances and accessories in one place.",
    footerExplore: "Explore the store",
    footerPurchases: "Your shopping",
    footerPolicy: "Shipping policy",
    footerPickup: "Free store pickup",
    footerSignIn: "Sign in or register",
    footerAdmin: "Merchant portal",
    footerCareTitle: "A thoughtful experience",
    footerCareText:
      "Shop with peace of mind and follow every step of your order.",
    trends: "Trends",
    returnsPolicy: "Returns & refunds",
    installApp: "Install store app",
    iosInstallTip: "On iPhone: Share → Add to Home Screen.",
    offlineTip: "Offline. Reconnect to complete purchases.",
    updateReady: "Update available · refresh",
    available: "In stock",
    soldOut: "Sold out",
    addBtn: "Add to cart",
    addedBtn: "Added",
    freePickupBadge: "Free store pickup",
    tryOnCardBtn: "Try on with AI",
    tryOnBlockedCard: "Try-on blocked (intimate item)",
    viewCart: "View cart",
    fullDesc: "Full description",
    catalogEyebrow: "CONDE SELECTION",
    catalogTitle: "Find your next favorite",
    productSingular: "product",
    productPlural: "products",
    tabAll: "Everything for you",
    filterPlaceholder: "Filter selection",
    sortName: "Sort: name",
    sortPriceAsc: "Lowest price",
    sortPriceDesc: "Highest price",
    discoverEyebrow: "A UNIVERSE OF POSSIBILITIES",
    discoverTitle: "What matches your style?",
    discoverAll: "View all products",
    discoverLink: "Explore",
    editorialTitleA: "Great choices.",
    editorialTitleEm: "Every day.",
    editorialDesc:
      "Find your style, discover a signature fragrance and elevate every detail.",
    editorialBtn: "View full catalog",
    copyright: "All rights reserved.",
  },
} as const;

export type TranslationKey = keyof (typeof translations)["pt-BR"];

type PreferencesContextValue = {
  theme: ThemeMode;
  lang: Locale;
  toggleTheme: () => void;
  setLang: (locale: Locale) => void;
  t: (key: TranslationKey) => string;
};

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [lang, setLangState] = useState<Locale>("pt-BR");

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(STORAGE_THEME_KEY);
      if (savedTheme === "dark" || savedTheme === "light") {
        setTheme(savedTheme);
        document.documentElement.dataset.theme = savedTheme;
      }
      const savedLang = localStorage.getItem(STORAGE_LANG_KEY);
      if (savedLang === "pt-BR" || savedLang === "en") {
        setLangState(savedLang);
        document.documentElement.lang = savedLang;
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function toggleTheme() {
    setTheme((prev) => {
      const next: ThemeMode = prev === "light" ? "dark" : "light";
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem(STORAGE_THEME_KEY, next);
      } catch {
        // ignore
      }
      return next;
    });
  }

  function setLang(locale: Locale) {
    setLangState(locale);
    document.documentElement.lang = locale;
    try {
      localStorage.setItem(STORAGE_LANG_KEY, locale);
    } catch {
      // ignore
    }
  }

  function t(key: TranslationKey): string {
    return translations[lang][key] || translations["pt-BR"][key];
  }

  return (
    <PreferencesContext.Provider value={{ theme, lang, toggleTheme, setLang, t }}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error("usePreferences must be used inside PreferencesProvider");
  }
  return ctx;
}
