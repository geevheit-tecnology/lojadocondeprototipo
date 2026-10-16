# Aceite local — 16/10/2026

Implementado:
- Web Next.js com catálogo via API, carrinho persistente no dispositivo, checkout convidado real e acompanhamento protegido por token.
- Admin com login do dono, produtos/primeira variação/estoque/imagem por URL, pedidos reais, transições e painel de uso do atendimento.
- Flutter com plataforma web, catálogo sem fallback de estoque fictício, carrinho persistente, checkout na API e acompanhamento no dispositivo.
- PostgreSQL conectado na inicialização, migrations, hidratação de imagens/variações, reserva e devolução transacional de estoque.
- PWA Next com manifest, ícones, instalação, atualização e tela offline.
- Mercado Pago hospedado preparado, desativado por padrão.
- WhatsApp oficial + Gemini preparados e desativados por pedido do dono.

Validar:
```sh
cd backend
GOCACHE=../.cache/go-build go test -race ./...
# Para executar os testes PostgreSQL, iniciar o banco e definir TEST_DATABASE_URL:
go test -v ./internal/infrastructure/postgres
```
```sh
cd web
npm run typecheck
npm run build
npm run test:e2e
```
```sh
cd frontend
flutter analyze
flutter test
flutter build web --dart-define=API_BASE_URL=https://sua-api
```

Os testes locais passaram: análise e 4 testes Flutter, build Flutter web, TypeScript/build Next, 4 testes no Chrome e testes Go com detector de concorrência. Os testes PostgreSQL são pulados sem `TEST_DATABASE_URL`.

Os testes do navegador usam respostas de API simuladas. Os testes Flutter verificam envio à API com cliente HTTP simulado. Isso não valida banco real, Meta, Google, Mercado Pago, instalação em telefone real ou ambiente publicado.

Limitações atuais e passos externos estão em `docs/DEPLOY.md` e `docs/AUTOMATION.md`. A loja ainda não deve ser considerada pronta para operação independente em produção até o aceite externo.

Recibos PDF, compartilhamento e exports internos estão documentados em `docs/RECEIPTS.md`. O frete por distância foi retirado desta etapa. Envios externos continuam desativados.
