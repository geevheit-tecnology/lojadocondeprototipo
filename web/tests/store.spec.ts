import { test, expect } from "@playwright/test";

const postalResult = {
  cep: "01001-000",
  logradouro: "Praça da Sé",
  bairro: "Sé",
  localidade: "São Paulo",
  uf: "SP",
};

test("postal lookup timeout leaves manual address entry available", async ({
  page,
}) => {
  await mockAPI(page);
  await page.clock.install();
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("https://viacep.com.br/ws/*/json/", async (route) => {
    await held;
    await route.abort().catch(() => {});
  });
  try {
    await page.goto("/checkout");
    await page
      .getByText("Preencher endereço pelo CEP", { exact: true })
      .click();
    await page.getByLabel("CEP", { exact: true }).fill("01001000");
    const requested = page.waitForRequest(
      "https://viacep.com.br/ws/01001000/json/",
    );
    await page.getByRole("button", { name: "Buscar CEP", exact: true }).click();
    await requested;
    await page.clock.fastForward(8100);
    await expect(
      page.locator(".address-lookup").getByRole("alert"),
    ).toContainText("A consulta demorou");
    await page.getByLabel("Logradouro").fill("Rua Manual");
    await page.getByLabel("Número ou S/N").fill("12");
    await page.getByLabel("Cidade", { exact: true }).fill("São Paulo");
    await page.getByLabel("Estado (UF)").selectOption("SP");
    await page.getByRole("button", { name: "Usar este endereço" }).click();
    await expect(page.getByLabel("Endereço no recibo (opcional)")).toHaveValue(
      "Rua Manual, 12 - São Paulo/SP - CEP 01001-000",
    );
  } finally {
    release();
  }
});

test("checkout retries a transient failure with the same key and preserves the cart", async ({
  page,
}) => {
  await mockAPI(page);
  const keys: string[] = [];
  await page.route("**/api/v1/orders", async (route) => {
    keys.push(route.request().headers()["idempotency-key"]);
    if (keys.length === 1) await route.abort("failed");
    else await route.fallback();
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Adicionar", exact: true }).click();
  await page.getByRole("link", { name: "Carrinho (1)" }).click();
  await page.getByLabel("Nome completo").fill("Cliente");
  await page.getByLabel("E-mail", { exact: true }).fill("client@example.com");
  await page.getByLabel("Telefone", { exact: true }).fill("11999999999");
  await page.getByRole("button", { name: "Registrar pedido" }).click();
  await expect(page.locator("main").getByRole("alert")).toBeVisible();
  await expect(page.getByRole("link", { name: "Carrinho (1)" })).toBeVisible();
  await page.getByRole("button", { name: "Registrar pedido" }).click();
  await expect(page.getByText("LC-123", { exact: true })).toBeVisible();
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]);
});

test("postal lookup saves city, state and CEP in the customer's receipt address", async ({
  page,
}) => {
  await mockAPI(page);
  await page.route("https://viacep.com.br/ws/*/json/", (route) =>
    route.fulfill({ json: postalResult }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Adicionar", exact: true }).click();
  await page.getByRole("link", { name: "Carrinho (1)" }).click();
  await page.getByLabel("Nome completo").fill("Cliente");
  await page.getByLabel("E-mail", { exact: true }).fill("client@example.com");
  await page.getByLabel("Telefone", { exact: true }).fill("11999999999");
  await page.getByText("Preencher endereço pelo CEP", { exact: true }).click();
  await page.getByLabel("CEP", { exact: true }).fill("01001000");
  await expect(page.getByLabel("CEP", { exact: true })).toHaveValue(
    "01001-000",
  );
  await page.getByLabel("CEP", { exact: true }).press("Enter");
  await expect(page.getByLabel("Cidade", { exact: true })).toHaveValue(
    "São Paulo",
  );
  await expect(page.getByLabel("Estado (UF)")).toHaveValue("SP");
  await page.getByLabel("Número ou S/N").fill("25");
  await page.getByLabel("Complemento", { exact: true }).fill("Sala 2");
  await page.getByRole("button", { name: "Usar este endereço" }).click();
  const address =
    "Praça da Sé, 25 - Sala 2 - Sé - São Paulo/SP - CEP 01001-000";
  await expect(page.getByLabel("Endereço no recibo (opcional)")).toHaveValue(
    address,
  );
  const request = page.waitForRequest(
    (r) => r.url().endsWith("/api/v1/orders") && r.method() === "POST",
  );
  await page.getByRole("button", { name: "Registrar pedido" }).click();
  expect((await request).postDataJSON().Address).toBe(
    `Retirada na loja. Endereço cadastral: ${address}`,
  );
  await expect(page.getByText("LC-123", { exact: true })).toBeVisible();
});

test("owner applies CEP to commercial receipt settings without changing other fields", async ({
  page,
}) => {
  await mockAPI(page);
  await page.route("https://viacep.com.br/ws/*/json/", (route) =>
    route.fulfill({ json: postalResult }),
  );
  let saved: Record<string, string> | null = null;
  await page.route("**/api/v1/admin/receipt-settings", async (route) => {
    if (route.request().method() === "PUT")
      saved = route.request().postDataJSON();
    await route.fulfill({
      json: {
        success: true,
        data: saved || {
          name: "Loja do Conde",
          document: "Documento comercial",
          address: "Endereço anterior",
          email: "loja@example.com",
          phone: "11999999999",
        },
      },
    });
  });
  await page.goto("/admin");
  await page.getByLabel("E-mail", { exact: true }).fill("owner@example.com");
  await page.getByLabel("Senha", { exact: true }).fill("test-password");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Visão geral", exact: true }),
  ).toBeVisible();
  await page.goto("/admin/configuracoes");
  await expect(page.getByLabel("Endereço comercial")).toHaveValue(
    "Endereço anterior",
  );
  await page.getByText("Preencher endereço pelo CEP", { exact: true }).click();
  await expect(page.getByLabel("Cidade", { exact: true })).toHaveValue(
    "São Paulo",
  );
  await expect(page.getByLabel("Estado (UF)")).toHaveValue("SP");
  await page.getByLabel("CEP", { exact: true }).fill("01001000");
  await page.getByRole("button", { name: "Buscar CEP", exact: true }).click();
  await expect(page.getByLabel("Cidade", { exact: true })).toHaveValue(
    "São Paulo",
  );
  // Lookup itself never replaces the persisted commercial address.
  await expect(page.getByLabel("Endereço comercial")).toHaveValue(
    "Endereço anterior",
  );
  await page.getByLabel("Número ou S/N").fill("10");
  await page.getByRole("button", { name: "Usar este endereço" }).click();
  await page.getByRole("button", { name: "Salvar dados do recibo" }).click();
  await expect(
    page.getByText("Dados da loja salvos.", { exact: false }),
  ).toBeVisible();
  expect(saved).toEqual({
    name: "Loja do Conde",
    document: "Documento comercial",
    address: "Praça da Sé, 10 - Sé - São Paulo/SP - CEP 01001-000",
    email: "loja@example.com",
    phone: "11999999999",
  });
  await page.reload();
  await expect(page.getByLabel("Endereço comercial")).toHaveValue(
    "Praça da Sé, 10 - Sé - São Paulo/SP - CEP 01001-000",
  );
});

test("invalid and unavailable CEP allow manual address entry on mobile", async ({
  page,
}) => {
  await mockAPI(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("https://viacep.com.br/ws/*/json/", (route) =>
    route.fulfill({ json: { erro: true } }),
  );
  await page.goto("/checkout");
  await page.getByText("Preencher endereço pelo CEP", { exact: true }).click();
  await page.getByLabel("CEP", { exact: true }).fill("123");
  await expect(
    page.getByRole("button", { name: "Buscar CEP", exact: true }),
  ).toBeDisabled();
  await page.getByLabel("CEP", { exact: true }).fill("99999999");
  await page.getByRole("button", { name: "Buscar CEP", exact: true }).click();
  await expect(
    page.locator(".address-lookup").getByRole("alert"),
  ).toContainText("CEP não encontrado");
  await page.route("https://viacep.com.br/ws/*/json/", (route) =>
    route.abort("failed"),
  );
  await page.getByRole("button", { name: "Buscar CEP", exact: true }).click();
  await expect(
    page.locator(".address-lookup").getByRole("alert"),
  ).toContainText("Consulta indisponível");
  await page.getByLabel("CEP", { exact: true }).fill("");
  await page.getByLabel("Logradouro").fill("Rua Manual");
  await page.getByLabel("Número ou S/N").fill("S/N");
  await page.getByLabel("Cidade", { exact: true }).fill("Salvador");
  await page.getByLabel("Estado (UF)").selectOption("BA");
  await page.getByRole("button", { name: "Usar este endereço" }).click();
  await expect(page.getByLabel("Endereço no recibo (opcional)")).toHaveValue(
    "Rua Manual, S/N - Salvador/BA",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
});

test("editing a CEP while a lookup is pending ignores stale results", async ({
  page,
}) => {
  await mockAPI(page);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("https://viacep.com.br/ws/01001000/json/", async (route) => {
    await gate;
    await route.fulfill({ json: postalResult }).catch(() => {});
  });
  await page.goto("/checkout");
  await page.getByText("Preencher endereço pelo CEP", { exact: true }).click();
  await page.getByLabel("CEP", { exact: true }).fill("01001000");
  const requested = page.waitForRequest(
    "https://viacep.com.br/ws/01001000/json/",
  );
  await page.getByRole("button", { name: "Buscar CEP", exact: true }).click();
  await requested;
  await page.getByLabel("CEP", { exact: true }).fill("40000000");
  await page.getByLabel("Cidade", { exact: true }).fill("Salvador");
  await page.getByLabel("Estado (UF)").selectOption("BA");
  release();
  await expect(page.getByLabel("Cidade", { exact: true })).toHaveValue(
    "Salvador",
  );
  await expect(page.getByLabel("Estado (UF)")).toHaveValue("BA");
  await expect(
    page.getByRole("button", { name: "Buscar CEP", exact: true }),
  ).toBeEnabled();
});
const product = {
  ID: "product-1",
  Name: "Camisa Conde",
  Slug: "camisa",
  Description: "Camisa de linho",
  Brand: "Conde",
  SKU: "CAM",
  PriceCents: 10000,
  Status: "PUBLISHED",
  Images: [],
  Variants: [
    {
      ID: "variant-1",
      SKU: "CAM-M",
      Size: "M",
      Color: "Azul",
      Model: "",
      Stock: 5,
    },
    {
      ID: "variant-2",
      SKU: "CAM-PREMIUM",
      Size: "M",
      Color: "Azul",
      Model: "Premium",
      Stock: 3,
      PriceCents: 15000,
    },
  ],
};
async function mockAPI(
  page: import("@playwright/test").Page,
  variant = "variant-1",
) {
  await page.route("**/api/v1/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    let data: unknown = {};
    if (url.pathname.endsWith("/receipts/capabilities"))
      data = { email_enabled: false, whatsapp_enabled: false };
    else if (url.pathname.endsWith("/admin/receipt-settings"))
      data = {
        name: "Loja do Conde",
        document: "",
        address: "",
        email: "",
        phone: "",
      };
    else if (url.pathname.endsWith("/orders/order-1/receipt")) {
      expect(req.headers().authorization).toBe("Bearer private-token");
      await route.fulfill({
        status: 200,
        contentType: "application/pdf",
        body: Buffer.from("%PDF-1.4\nTest PDF download transport\n%%EOF"),
      });
      return;
    } else if (url.pathname.endsWith("/products")) data = [product];
    else if (url.pathname.endsWith("/auth/login"))
      data = { access_token: "owner-token" };
    else if (url.pathname.endsWith("/admin/orders")) data = [];
    else if (url.pathname.endsWith("/admin/automation"))
      data = {
        available: false,
        database: false,
        enabled: false,
        daily_ai_limit: 0,
        inbox: [],
        billing_note: "Contadores de uso, não fatura.",
      };
    else if (url.pathname.endsWith("/orders") && req.method() === "POST") {
      expect(req.headers()["idempotency-key"]).toBeTruthy();
      expect(req.postDataJSON().Items).toEqual([
        { ProductID: "product-1", VariantID: variant, Quantity: 1 },
      ]);
      data = {
        order: {
          ID: "order-1",
          Number: "LC-123",
          Status: "PENDING_PAYMENT",
          CustomerName: "Cliente",
          TotalCents: 10000,
        },
        access_token: "private-token",
      };
    } else if (url.pathname.endsWith("/orders/order-1")) {
      expect(["Bearer private-token", "Bearer owner-token"]).toContain(
        req.headers().authorization,
      );
      data = {
        ID: "order-1",
        Number: "LC-123",
        Status: "PAID",
        TotalCents: 10000,
      };
    }
    await route.fulfill({ json: { success: true, data } });
  });
}
test("catalog, persistent cart, checkout and protected tracking", async ({
  page,
}) => {
  await mockAPI(page);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Camisa Conde" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Adicionar", exact: true }).click();
  await page.reload();
  await page.getByRole("link", { name: "Carrinho (1)" }).click();
  await page.getByLabel("Nome completo").fill("Cliente");
  await page.getByLabel("E-mail", { exact: true }).fill("client@example.com");
  await page.getByLabel("Telefone", { exact: true }).fill("11999999999");
  await page.getByRole("button", { name: "Registrar pedido" }).click();
  await expect(page.getByText("LC-123", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Acompanhar pedidos" }).click();
  await expect(page.getByText("PAID", { exact: true })).toBeVisible();
});
test("owner panel starts with WhatsApp and AI disabled", async ({ page }) => {
  await mockAPI(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin");
  await page.getByLabel("E-mail", { exact: true }).fill("owner@example.com");
  await page.getByLabel("Senha", { exact: true }).fill("test-password");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Visão geral", exact: true }),
  ).toBeVisible();
  await page.goto("/admin/atendimento");
  await expect(
    page.getByText("Integração externa desativada para validação", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(page.getByLabel("Ativar respostas automáticas")).toBeDisabled();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
});
test("PWA manifest, icons and offline navigation", async ({
  page,
  context,
  request,
}) => {
  const manifest = await request.get("/manifest.webmanifest");
  expect(manifest.ok()).toBeTruthy();
  expect((await manifest.json()).display).toBe("standalone");
  for (const size of [192, 512])
    expect((await request.get(`/icon-${size}.png`)).ok()).toBeTruthy();
  await mockAPI(page);
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Você está sem conexão" }),
  ).toBeVisible();
  await context.setOffline(false);
});

test("checkout keeps the selected model and variant price", async ({
  page,
}) => {
  await mockAPI(page, "variant-2");
  await page.goto("/");
  await page.getByLabel("Variação de Camisa Conde").selectOption("variant-2");
  await page.getByRole("button", { name: "Adicionar", exact: true }).click();
  await page.getByRole("link", { name: "Carrinho (1)" }).click();
  await expect(page.getByText(/Produtos:.*150,00/)).toBeVisible();
  await page.getByLabel("Nome completo").fill("Cliente");
  await page.getByLabel("E-mail", { exact: true }).fill("client@example.com");
  await page.getByLabel("Telefone", { exact: true }).fill("11999999999");
  await page.getByRole("button", { name: "Registrar pedido" }).click();
  await expect(page.getByText("LC-123", { exact: true })).toBeVisible();
});

test("marketplace navigation filters the catalog and banners switch", async ({
  page,
}) => {
  await mockAPI(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Próximo destaque" }).click();
  await expect(
    page.getByRole("heading", { name: /Presença que/ }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Categorias" })
    .getByRole("link", { name: "Perfumes", exact: true })
    .click();
  await expect(page.getByText("Nenhuma escolha por aqui ainda")).toBeVisible();
  await page
    .getByRole("button", { name: "Ver todos os produtos", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Camisa Conde" }),
  ).toBeVisible();
});

test("visible support answers catalog questions without activating WhatsApp", async ({
  page,
}) => {
  await mockAPI(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Abrir atendimento e WhatsApp" })
    .click();
  const panel = page.getByRole("dialog", {
    name: "Atendimento da Loja do Conde",
  });
  await expect(panel.getByText("WhatsApp ainda não ativado")).toBeVisible();
  await panel
    .getByRole("button", { name: "Quais produtos vocês têm?", exact: true })
    .click();
  await expect(panel.getByRole("log")).toContainText(
    "Camisa Conde — R$ 100,00",
  );
  await panel
    .getByRole("button", { name: "Como retiro meu pedido?", exact: true })
    .click();
  await expect(panel.getByRole("log")).toContainText(
    "retirada na loja, sem custo de frete",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  const bounds = await panel.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390);
  await page.keyboard.press("Escape");
  await expect(panel).not.toBeVisible();
});

test("customer downloads only the PDF and can prepare it for sharing", async ({
  page,
}) => {
  await mockAPI(page);
  await page.addInitScript(() =>
    localStorage.setItem(
      "@lojadoconde:receipts",
      JSON.stringify([
        {
          order: {
            ID: "order-1",
            Number: "LC-123",
            Status: "PAID",
            TotalCents: 10000,
          },
          access_token: "private-token",
        },
      ]),
    ),
  );
  await page.goto("/pedidos");
  await expect(
    page.getByText("Recibo de pagamento", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Exportar JSON" })).toHaveCount(
    0,
  );
  await expect(page.getByRole("button", { name: "Exportar TXT" })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: "Enviar por e-mail" }),
  ).toBeDisabled();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar PDF", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("pedido-LC-123.pdf");
  await page
    .getByRole("button", { name: "Compartilhar PDF", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Baixar arquivo para anexar" }),
  ).toBeVisible();
});
test("owner can export JSON and TXT while direct sending stays off", async ({
  page,
}) => {
  await mockAPI(page);
  await page.route("**/api/v1/admin/orders", (route) =>
    route.fulfill({
      json: {
        success: true,
        data: [
          {
            ID: "order-1",
            Number: "LC-123",
            Status: "PAID",
            TotalCents: 10000,
            CustomerName: "Cliente",
          },
        ],
      },
    }),
  );
  await page.route(
    "**/api/v1/admin/orders/order-1/export?format=*",
    async (route) => {
      expect(route.request().headers().authorization).toBe(
        "Bearer owner-token",
      );
      const format = new URL(route.request().url()).searchParams.get("format");
      await route.fulfill({
        contentType: format === "json" ? "application/json" : "text/plain",
        body:
          format === "json"
            ? JSON.stringify({ schema_version: "1.0", order_number: "LC-123" })
            : "Loja do Conde\nLC-123",
      });
    },
  );
  await page.goto("/admin");
  await page.getByLabel("E-mail", { exact: true }).fill("owner@example.com");
  await page.getByLabel("Senha", { exact: true }).fill("test-password");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Visão geral", exact: true }),
  ).toBeVisible();
  await page.goto("/admin/pedidos/order-1");
  await page
    .getByText("Recibo e arquivos deste pedido", { exact: true })
    .click();
  for (const format of ["JSON", "TXT"]) {
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: `Exportar ${format}` }).click();
    expect((await download).suggestedFilename()).toBe(
      `pedido-LC-123.${format.toLowerCase()}`,
    );
  }
  await expect(
    page.getByRole("button", { name: "Enviar por WhatsApp" }),
  ).toBeDisabled();
});

test("owner uploads a photo and saves description without losing product fields", async ({
  page,
}) => {
  await mockAPI(page);
  const existing = {
    ...product,
    CategoryID: "cat-shirts",
    PromotionalCents: 9000,
    Images: [
      { URL: "https://example.com/original.jpg" },
      { URL: "https://example.com/second.jpg" },
    ],
  };
  await page.route("**/api/v1/admin/products", async (route) => {
    if (route.request().method() === "GET")
      await route.fulfill({ json: { success: true, data: [existing] } });
    else await route.fulfill({ json: { success: true, data: existing } });
  });
  const uploaded = "/api/v1/media/0123456789abcdef0123456789abcdef.jpg";
  await page.route("**/api/v1/admin/media", async (route) => {
    expect(route.request().headers().authorization).toBe("Bearer owner-token");
    expect(route.request().headers()["content-type"]).toContain(
      "multipart/form-data; boundary=",
    );
    await route.fulfill({ json: { success: true, data: { url: uploaded } } });
  });
  const saves: Record<string, unknown>[] = [];
  await page.route("**/api/v1/admin/products/product-1", async (route) => {
    saves.push(route.request().postDataJSON());
    await route.fulfill({ json: { success: true, data: existing } });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin");
  await page.getByLabel("E-mail", { exact: true }).fill("owner@example.com");
  await page.getByLabel("Senha", { exact: true }).fill("test-password");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Visão geral", exact: true }),
  ).toBeVisible();
  await page.goto("/admin/produtos");
  await page.getByRole("link", { name: "Editar", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Descrição", exact: true })
    .fill("Linho natural\n\nCuidados: lavar à mão.");
  await page.getByRole("button", { name: "Salvar produto" }).click();
  await expect(page.getByText("Produto salvo com sucesso.")).toBeVisible();
  expect(saves[0]).not.toHaveProperty("image_url");
  expect(saves[0]).toMatchObject({
    slug: "camisa",
    category_id: "cat-shirts",
    promotional_price_cents: 9000,
  });
  await page.getByRole("link", { name: "Editar", exact: true }).click();
  await page.getByLabel("Enviar foto do computador").setInputFiles({
    name: "bad.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from("<svg/>"),
  });
  await expect(page.locator(".admin-gallery").getByRole("alert")).toContainText(
    "JPG ou PNG",
  );
  await page.getByLabel("Enviar foto do computador").setInputFiles({
    name: "shirt.png",
    mimeType: "image/png",
    buffer: Buffer.from("browser upload transport fixture"),
  });
  await expect(page.locator(".admin-gallery").getByRole("alert")).toHaveCount(
    0,
  );
  await page
    .getByRole("textbox", { name: "Descrição", exact: true })
    .fill("Descrição nova\n\nMedidas e cuidados.");
  await expect(page.getByLabel("Prévia do conteúdo")).toContainText(
    "Descrição nova",
  );
  await page.screenshot({
    path: "/tmp/loja-spec1-admin-mobile.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Salvar produto" }).click();
  await expect(page.getByText("Produto salvo com sucesso.")).toBeVisible();
  expect(saves[1]).toMatchObject({
    images: expect.arrayContaining([
      expect.objectContaining({ URL: uploaded }),
    ]),
    description: "Descrição nova\n\nMedidas e cuidados.",
    promotional_price_cents: 9000,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});

test("product photos open details and buying keeps the selected variant and quantity", async ({
  page,
}) => {
  await mockAPI(page, "variant-2");
  await page.route("**/api/v1/products/camisa", (route) =>
    route.fulfill({
      json: {
        success: true,
        data: {
          ...product,
          Description: "Linho natural.\n\nMedidas e cuidados: lavar à mão.",
          Images: [
            { URL: "/images/editorial-fashion.jpg" },
            { URL: "/images/editorial-wardrobe.jpg" },
          ],
        },
      },
    }),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByLabel("Variação de Camisa Conde").selectOption("variant-2");
  await page
    .getByRole("link", { name: "Ver produto: Camisa Conde", exact: true })
    .click();
  await expect(page).toHaveURL(/\/produto\/camisa\?variacao=variant-2/);
  await expect(
    page.getByRole("heading", { name: "Camisa Conde", exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Variação de Camisa Conde")).toHaveValue(
    "variant-2",
  );
  await expect(page.locator(".product-detail-price")).toContainText("150,00");
  await expect(page.locator(".product-detail-description")).toContainText(
    "Medidas e cuidados: lavar à mão.",
  );
  await page.getByRole("button", { name: "Ver foto 2", exact: true }).click();
  await expect(page.locator(".product-detail-photo img")).toHaveAttribute(
    "src",
    "/images/editorial-wardrobe.jpg",
  );
  await page.getByRole("button", { name: "Ampliar foto do produto" }).click();
  await expect(
    page.getByRole("dialog", { name: "Foto ampliada do produto" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("dialog", { name: "Foto ampliada do produto" }),
  ).not.toBeVisible();
  await page.getByRole("button", { name: "Aumentar quantidade" }).click();
  await expect(page.getByLabel("Quantidade", { exact: true })).toHaveValue("2");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page
    .getByRole("button", { name: "Comprar agora", exact: true })
    .click();
  await expect(page).toHaveURL(/\/checkout$/);
  await expect(page.getByLabel("Subtotal de Camisa Conde")).toContainText(
    "300,00",
  );
  await expect(page.getByText(/150,00 por unidade/)).toBeVisible();
  await page.getByLabel("Quantidade de Camisa Conde").fill("1");
  await expect(page.getByLabel("Subtotal de Camisa Conde")).toContainText(
    "150,00",
  );
  await page.getByLabel("Nome completo").fill("Cliente");
  await page.getByLabel("E-mail", { exact: true }).fill("client@example.com");
  await page.getByLabel("Telefone", { exact: true }).fill("11999999999");
  await page.getByRole("button", { name: "Registrar pedido" }).click();
  await expect(page.getByText("LC-123", { exact: true })).toBeVisible();
});

test("product details recover from a missing product and block sold out variants", async ({
  page,
}) => {
  await mockAPI(page);
  let available = false;
  await page.route("**/api/v1/products/camisa", (route) =>
    route.fulfill(
      available
        ? {
            json: {
              success: true,
              data: {
                ...product,
                Variants: product.Variants.map((v) => ({ ...v, Stock: 0 })),
              },
            },
          }
        : {
            status: 404,
            json: {
              success: false,
              error: { message: "Produto não encontrado" },
            },
          },
    ),
  );
  await page.goto("/produto/camisa");
  await expect(
    page.getByRole("heading", { name: "Produto indisponível" }),
  ).toBeVisible();
  available = true;
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(
    page.getByRole("heading", { name: "Camisa Conde", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Esta variação está esgotada", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Comprar agora", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Adicionar ao carrinho", exact: true }),
  ).toBeDisabled();
});
