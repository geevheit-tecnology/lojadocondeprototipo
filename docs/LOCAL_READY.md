# Aceite local — 16/10/2026

> Complemento de CEP em 21/10/2026: origem São Paulo/SP, ViaCEP nos endereços dos recibos e checkout, edição manual e tratamento de falhas. TypeScript/build e testes Go dos pacotes afetados aprovados; 21 cenários de navegador validados (20 na suíte completa e cenário mobile aprovado em reexecução após correção de seletor do teste). Ver `docs/RECEIPTS.md`.

> Atualização em 21/10/2026: ver `docs/LANCAMENTO.md` para o estado vigente. PostgreSQL 17 local validado com migrations 001–005, RLS e testes de repositórios; expiração de reservas implementada; upload Supabase preparado e testado com HTTP simulado. Go/race, vet, TypeScript, build Next e 17 testes de navegador aprovados. Flutter congelado, fora do CI e do aceite de lançamento. O restante deste documento registra o histórico de 16/10.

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
