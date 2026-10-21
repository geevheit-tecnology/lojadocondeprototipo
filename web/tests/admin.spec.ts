import { test, expect, Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
test.setTimeout(60000);

async function managementAPI(page: Page) {
  const state = {
    products: [
      {
        ID: "product-1",
        Name: "Camisa Conde",
        Slug: "camisa",
        Description: "Linho natural",
        Brand: "Conde",
        SKU: "CAM",
        PriceCents: 10000,
        PromotionalCents: null as number | null,
        Status: "PUBLISHED",
        Images: [] as { URL: string; Alt?: string; Position?: number }[],
        Variants: [
          {
            ID: "variant-1",
            SKU: "CAM-M",
            Size: "M",
            Color: "Azul",
            Model: "",
            Stock: 4,
            PriceCents: null as number | null,
          },
        ],
      },
    ],
    orders: [
      {
        ID: "order-paid",
        Number: "LC-100",
        Status: "PAID",
        CustomerName: '=HYPERLINK("bad")',
        CustomerEmail: "ana@example.com",
        CustomerPhone: "11999999999",
        Address: "Retirada na loja",
        TotalCents: 20000,
        SubtotalCents: 20000,
        ShippingCents: 0,
        DiscountCents: 0,
        CreatedAt: "2026-10-20T15:00:00Z",
        PaymentReview: false,
        Items: [
          {
            ProductID: "product-1",
            VariantID: "variant-1",
            Name: "Camisa Conde",
            SKU: "CAM-M",
            Quantity: 2,
            UnitCents: 10000,
            TotalCents: 20000,
          },
        ],
      },
      {
        ID: "order-pending",
        Number: "LC-101",
        Status: "PENDING_PAYMENT",
        CustomerName: "Ana",
        CustomerEmail: "ana@example.com",
        CustomerPhone: "11999999999",
        Address: "Retirada na loja",
        TotalCents: 10000,
        SubtotalCents: 10000,
        ShippingCents: 0,
        DiscountCents: 0,
        CreatedAt: "2026-10-20T16:00:00Z",
        PaymentReview: false,
        Items: [],
      },
      {
        ID: "order-cancelled",
        Number: "LC-102",
        Status: "CANCELLED",
        CustomerName: "Bia",
        CustomerEmail: "bia@example.com",
        CustomerPhone: "11988888888",
        Address: "Retirada na loja",
        TotalCents: 5000,
        SubtotalCents: 5000,
        ShippingCents: 0,
        DiscountCents: 0,
        CreatedAt: "2026-10-19T16:00:00Z",
        PaymentReview: false,
        Items: [],
      },
    ],
  };
  await page.route("**/api/v1/**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace("/api/v1", "");
    const method = req.method();
    const ok = async (data: unknown) =>
      route.fulfill({ json: { success: true, data } });
    if (path === "/auth/login") return ok({ access_token: "owner-token" });
    if (req.headers().authorization !== "Bearer owner-token")
      return route.fulfill({
        status: 401,
        json: { success: false, error: { message: "Sessão expirada" } },
      });
    if (path === "/admin/system")
      return ok({
        database: true,
        media: true,
        payments: false,
        environment: "development",
      });
    if (path === "/admin/products" && method === "GET")
      return ok(state.products);
    if (path === "/admin/products" && method === "POST") {
      const body = req.postDataJSON();
      expect(body.variants.length).toBeGreaterThan(0);
      const p = {
        ID: `product-${state.products.length + 1}`,
        Name: body.name,
        Slug: body.slug || "camiseta-teste",
        Description: body.description,
        Brand: body.brand,
        SKU: body.sku,
        PriceCents: body.price_cents,
        PromotionalCents: body.promotional_price_cents,
        Status: body.status,
        Images: body.images || [],
        Variants: body.variants.map(
          (v: Record<string, unknown>, i: number) => ({
            ...v,
            ID: `new-variant-${i}`,
          }),
        ),
      };
      state.products.push(p);
      return ok(p);
    }
    if (path.endsWith("/status")) {
      const id = path.split("/")[3];
      const p = state.products.find((p) => p.ID === id)!;
      p.Status = req.postDataJSON().status;
      return ok(p);
    }
    if (path.endsWith("/stock")) {
      const parts = path.split("/");
      const p = state.products.find((p) => p.ID === parts[3])!;
      const v = p.Variants.find((v) => v.ID === parts[5])!;
      const body = req.postDataJSON();
      if (body.expected_stock !== v.Stock)
        return route.fulfill({
          status: 409,
          json: {
            success: false,
            error: {
              message:
                "O estoque mudou. Atualize a lista antes de tentar novamente.",
            },
          },
        });
      v.Stock = body.quantity;
      return ok(p);
    }
    if (path === "/admin/media") {
      expect(req.headers()["content-type"]).toContain("multipart/form-data");
      return ok({ url: "/api/v1/media/0123456789abcdef0123456789abcdef.jpg" });
    }
    if (path === "/admin/orders") return ok(state.orders);
    if (path.startsWith("/orders/"))
      return ok(state.orders.find((o) => o.ID === path.split("/")[2]));
    if (path.startsWith("/admin/orders/") && method === "PATCH") {
      const o = state.orders.find((o) => o.ID === path.split("/")[3])!;
      const next = req.postDataJSON().Status;
      expect(["PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"]).toContain(
        next,
      );
      o.Status = next;
      return ok(o);
    }
    if (path === "/admin/automation")
      return ok({
        available: false,
        database: true,
        enabled: false,
        daily_ai_limit: 0,
        inbox: [],
        billing_note: "Contadores de uso.",
      });
    return ok({});
  });
  return state;
}
async function login(page: Page) {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.getByLabel("E-mail", { exact: true }).fill("owner@example.com");
  await page.getByLabel("Senha", { exact: true }).fill("owner-test-password");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Visão geral", exact: true }),
  ).toBeVisible();
}

test("management has separate modules, restores the tab session and logs out", async ({
  page,
}) => {
  await managementAPI(page);
  await login(page);
  const nav = page.getByRole("navigation", { name: "Gestão da loja" });
  await expect(nav.getByRole("link")).toHaveCount(8);
  await nav.getByRole("link", { name: "Produtos", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Produtos", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByText("Camisa Conde", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Sair", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.goto("/admin/estoque");
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(
    page.getByRole("heading", { name: "Estoque", exact: true }),
  ).toHaveCount(0);
});

test("owner creates a product with photos, promotion and multiple variations, then controls publication", async ({
  page,
}) => {
  const state = await managementAPI(page);
  await login(page);
  await page.goto("/admin/produtos/novo");
  await page.getByLabel("Nome", { exact: true }).fill("Camiseta Teste");
  await page.getByLabel("SKU", { exact: true }).fill("CAM-TEST");
  await page.getByLabel("Preço (R$)", { exact: true }).fill("99");
  await page.getByLabel("Preço promocional (R$)", { exact: true }).fill("79");
  await page
    .getByLabel("Descrição", { exact: true })
    .fill("Algodão\n\nLavar à mão.");
  await page
    .getByLabel("Enviar foto do computador")
    .setInputFiles({
      name: "camisa.png",
      mimeType: "image/png",
      buffer: Buffer.from("upload transport fixture"),
    });
  await expect(page.getByText("1/10 fotos", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Adicionar variação/ }).click();
  await page
    .getByLabel("SKU da variação 1", { exact: true })
    .fill("CAM-TEST-M");
  await page.getByLabel("Tamanho da variação 1", { exact: true }).fill("M");
  await page.getByLabel("Estoque da variação 1", { exact: true }).fill("3");
  await page
    .getByLabel("SKU da variação 2", { exact: true })
    .fill("CAM-TEST-G");
  await page.getByLabel("Tamanho da variação 2", { exact: true }).fill("G");
  await page.getByLabel("Estoque da variação 2", { exact: true }).fill("2");
  await page
    .getByRole("button", { name: "Salvar produto", exact: true })
    .click();
  await expect(page.getByText("Produto salvo com sucesso.")).toBeVisible();
  const created = state.products.find((p) => p.SKU === "CAM-TEST")!;
  expect(created.Variants).toHaveLength(2);
  expect(created.Images).toHaveLength(1);
  expect(created.PromotionalCents).toBe(7900);
  const row = page.getByRole("row").filter({ hasText: "Camiseta Teste" });
  await row.getByRole("button", { name: "Publicar", exact: true }).click();
  await expect(row.getByText("Publicado", { exact: true })).toBeVisible();
  expect(created.Status).toBe("PUBLISHED");
  await row.getByRole("button", { name: "Despublicar", exact: true }).click();
  await expect(row.getByText("Rascunho", { exact: true })).toBeVisible();
  expect(created.Status).toBe("DRAFT");
});

test("stock conflicts do not overwrite a concurrent sale and a refreshed adjustment succeeds", async ({
  page,
}) => {
  const state = await managementAPI(page);
  await login(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin/estoque");
  await page.getByRole("button", { name: "Ajustar estoque de CAM-M" }).click();
  state.products[0].Variants[0].Stock = 6;
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nova quantidade").fill("9");
  await dialog.getByRole("button", { name: "Confirmar ajuste" }).click();
  await expect(dialog.getByRole("alert")).toContainText("O estoque mudou");
  expect(state.products[0].Variants[0].Stock).toBe(6);
  await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();
  await page
    .getByRole("button", { name: "Atualizar estoque", exact: true })
    .click();
  await expect(
    page.getByRole("cell", { name: "6 un.", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Ajustar estoque de CAM-M" }).click();
  await dialog.getByLabel("Nova quantidade").fill("9");
  await dialog.getByRole("button", { name: "Confirmar ajuste" }).click();
  await expect(page.getByText("Estoque ajustado com sucesso.")).toBeVisible();
  expect(state.products[0].Variants[0].Stock).toBe(9);
  expect(state.products[0].Name).toBe("Camisa Conde");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});

test("order details show items and perform only valid fulfillment transitions", async ({
  page,
}) => {
  const state = await managementAPI(page);
  await login(page);
  await page.goto("/admin/pedidos/order-paid");
  await expect(
    page.getByRole("heading", { name: "Pedido LC-100", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "Camisa Conde CAM-M" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Marcar como pago/ }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Iniciar preparação", exact: true })
    .click();
  await expect(page.getByText("Em preparação", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Marcar como enviado", exact: true })
    .click();
  await expect(page.getByText("Enviado", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Concluir pedido", exact: true })
    .click();
  await expect(page.getByText("Concluído", { exact: true })).toBeVisible();
  expect(state.orders[0].Status).toBe("DELIVERED");
});

test("customer history and reports use actual orders and CSV export escapes spreadsheet formulas", async ({
  page,
}) => {
  await managementAPI(page);
  await login(page);
  await page.goto("/admin/clientes");
  await expect(page.getByRole("row")).toHaveCount(3);
  await page
    .getByLabel("Buscar cliente", { exact: true })
    .fill("ana@example.com");
  const row = page.getByRole("row").filter({ hasText: "ana@example.com" });
  await expect(row.getByRole("cell", { name: "2", exact: true })).toBeVisible();
  await page.goto("/admin/relatorios");
  await expect(
    page.locator(".admin-metric").filter({ has: page.getByText("Receita confirmada", { exact: true }) }),
  ).toContainText("200,00");
  const waiting = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Exportar relatório CSV", exact: true })
    .click();
  const download = await waiting;
  expect(download.suggestedFilename()).toBe("relatorio-vendas-conde.csv");
  const contents = await readFile((await download.path())!, "utf8");
  expect(contents).toContain("\"'=HYPERLINK");
  await page.getByLabel("Data inicial", { exact: true }).fill("2026-10-21");
  await expect(
    page.getByText("Sem receita confirmada neste período", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Exportar relatório CSV", exact: true }),
  ).toBeDisabled();
});

test("an expired owner session returns to login instead of leaving private content visible", async ({
  page,
}) => {
  await managementAPI(page);
  await login(page);
  await page.route("**/api/v1/admin/products", (route) =>
    route.fulfill({
      status: 401,
      json: { success: false, error: { message: "Sessão expirada" } },
    }),
  );
  await page.goto("/admin/produtos");
  await expect(page).toHaveURL(/\/admin\/login$/);
  expect(
    await page.evaluate(() => sessionStorage.getItem("conde:owner-session")),
  ).toBeNull();
});
