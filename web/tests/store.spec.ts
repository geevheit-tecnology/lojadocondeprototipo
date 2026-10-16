import { test, expect } from "@playwright/test";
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
      expect(req.headers().authorization).toBe("Bearer private-token");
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
