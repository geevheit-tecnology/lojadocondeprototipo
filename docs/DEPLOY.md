# Deploy — situação em 16/10/2026

> Atualização local em 21/10/2026: a fonte vigente é `docs/LANCAMENTO.md`. Flutter está congelado e fora do lançamento/CI. PostgreSQL 17 temporário validou as migrations 001–005 e os testes de estoque, pagamentos e RLS. Nenhum deploy foi executado nesta etapa. As seções abaixo de 16/10 são históricas quando divergirem destas atualizações.

## Complemento para a próxima publicação — 21/10/2026

- Executar `go run ./cmd/migrate` antes de publicar a API atualizada. A migration 005 cria `reservation_expires_at`: novas reservas vencem em 24 horas; pedidos existentes recebem 24 horas a partir da aplicação da migration. O startup/readiness exige a nova coluna.
- Com PostgreSQL configurado, o processo Go cancela até 100 pedidos vencidos por rodada, na inicialização e a cada minuto. Pagamentos aprovados e pedidos em revisão ficam protegidos. A liberação de estoque é transacional e repetível sem duplicar devoluções; pagamento posterior ao cancelamento exige revisão do dono. Confirmar o prazo de 24 horas com o dono antes da operação.
- Para fotos no Supabase, criar um bucket **público somente para imagens do catálogo**. Configurar no backend `SUPABASE_URL` (HTTPS, sem caminho), `SUPABASE_SERVICE_ROLE_KEY` e `SUPABASE_STORAGE_BUCKET` em conjunto. Não criar policies públicas de escrita; upload passa por `/api/v1/admin/media` com autenticação do dono. A chave privada nunca entra em variáveis `NEXT_PUBLIC_*` ou no navegador. [Referência de acesso ao Storage](https://supabase.com/docs/guides/storage/security/access-control).
- O adaptador envia JPEG reencodificado com nome aleatório, sem sobrescrever objetos. Quando Supabase está configurado, ele tem prioridade sobre `MEDIA_DIR`; falha remota retorna erro sem gravar silenciosamente no disco local. Sem configuração Supabase, o upload local existente continua disponível com `MEDIA_DIR` persistente.
- Testes de Storage usaram servidor HTTP simulado; criar foto, exibi-la na loja e verificar persistência no projeto Supabase real continuam pendentes.
- Validações locais: Go/race com PostgreSQL 17, vet, TypeScript, build Next e 17 testes de navegador aprovados. Os testes de navegador continuam usando API simulada; não substituem compra publicada.

Código preparado e validado localmente. Não foi realizado novo deploy nesta etapa. Os registros de publicação anteriores não comprovam a versão atualmente hospedada.

## Arquitetura

- `web/`: loja Next.js e PWA principal, com `/`, `/checkout`, `/pedidos` e `/admin`.
- `frontend/`: cliente Flutter alternativo, agora com plataforma web e checkout na mesma API.
- `backend/`: API Go persistente quando `DATABASE_URL` está configurada; worker WhatsApp no mesmo processo.
- PostgreSQL: migrations versionadas e estoque transacional.

Publicar a PWA Next não exige publicar Flutter. Se publicar os dois, use domínios distintos apontando para a mesma API.

## Preparação local com persistência

Com Docker iniciado, na raiz:

```sh
docker compose up -d db
```

Em `backend/`, defina `DATABASE_URL=postgres://conde:local-development-only@127.0.0.1:5433/lojado_conde?sslmode=disable` apenas para esse banco local. Carregue as demais variáveis de `.env.example` de forma segura; a API não carrega `.env` automaticamente.

```sh
go run ./cmd/migrate
# Digite uma senha de pelo menos 12 caracteres no stdin para gerar o hash:
go run ./cmd/hash-password
# Configure ADMIN_EMAIL e ADMIN_PASSWORD_HASH no ambiente antes de iniciar:
go run ./cmd/api
```

O hash deve ser tratado como uma string literal: `$` não deve ser expandido pelo shell. Não há senha administrativa padrão. Não registre senha real em argumentos/histórico.

Cadastrar produtos e estoque pelo painel do dono. A operação padrão é retirada na loja, sem frete. Entrega, região e tarifas precisam ser definidas antes de oferecê-las ao cliente.

## Banco real

1. Criar banco/projeto PostgreSQL e uma conexão TLS privada para o backend.
2. Fazer backup e revisar migrations se o banco já contiver tabelas deste sistema.
3. Executar `go run ./cmd/migrate` com a conexão correta; ou `/app/migrate /app/migrations` na imagem Docker.
4. Se a migration inicial já foi aplicada manualmente, reconciliar o histórico `schema_migrations` antes de usar o runner. Não reaplicar cegamente 001 sobre tabelas existentes.
5. As migrations habilitam RLS nas tabelas da loja, sem policies públicas. O backend deve usar uma role privada com acesso às tabelas (proprietária ou com BYPASSRLS, por enquanto). Não existe acesso direto do navegador ao Supabase.
6. Validar gravação, leitura, estoque concorrente, cancelamento e sobrevivência ao reinício.

O Docker local estava desligado durante esta implementação. Os testes PostgreSQL foram preparados mas não executados contra um banco real nesta sessão.

## Backend de produção

- Usar `APP_ENV=production`, `DATABASE_URL`, `JWT_SECRET` forte, `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, `PAYMENT_WEBHOOK_SECRET` próprio e `CORS_ALLOWED_ORIGINS` com os domínios HTTPS exatos.
- `HTTP_ADDR` deve corresponder à porta do provedor. Configurar TLS no proxy/provedor.
- Build Docker pela raiz: `docker build -f backend/Dockerfile -t loja-do-conde-api .`.
- Health: `/api/v1/health`. Readiness com banco/migration: `/api/v1/ready`.
- A rota de token administrativo de desenvolvimento não existe em staging/produção. O webhook genérico de pagamento simulado também não.
- A API rejeita pagamento mock em produção e não substitui banco indisponível por memória.
- Fazer backup, definir retenção de dados e monitorar falhas. Não expor a porta PostgreSQL à internet.

## Web / Vercel

Configure o projeto com **Root Directory = web**. Use `web/vercel.json` e `NEXT_PUBLIC_API_BASE_URL=https://seu-backend` antes do build. O `vercel.json` da raiz é legado e não deve reger um projeto com raiz `web`.

```sh
cd web
npm ci
npm run typecheck
npm run build
```

A URL da API é pública, as credenciais não. O manifest, ícones e service worker estão incluídos. O worker não guarda catálogo, API, admin ou pedidos em cache. Offline mostra uma tela de reconexão, sem aceitar compras.

Validar instalação e atualização em Android e iPhone reais após HTTPS. Testes locais no Chrome não substituem essa validação.

## Flutter web alternativo

```sh
cd frontend
flutter analyze
flutter test
flutter build web --dart-define=API_BASE_URL=https://seu-backend
```

Publicar `frontend/build/web/` em hospedagem estática HTTPS. O build feito nesta sessão usou `https://api.example.invalid` apenas para validar compilação: gere novamente com a URL real antes de publicar. O carrinho e os tokens de acompanhamento ficam no dispositivo; o pedido real fica no backend.

## Pagamento opcional preparado

O padrão é `PAYMENT_PROVIDER=disabled`. Nenhuma cobrança real foi criada nesta etapa.

O adaptador preparado usa Mercado Pago Checkout Pro hospedado (PIX/cartão conforme a conta do vendedor). Para validar, configurar no backend:

- `PAYMENT_PROVIDER=mercadopago`
- `MERCADOPAGO_ACCESS_TOKEN`
- `MERCADOPAGO_WEBHOOK_SECRET`
- `MERCADOPAGO_WEBHOOK_URL=https://api.../api/v1/webhooks/mercadopago`
- `STORE_URL=https://loja...`

O webhook verifica assinatura e consulta o pagamento diretamente ao provedor. Confere moeda, valor e referência do pedido. O retorno do navegador não aprova pagamento. Aprovações duplicadas com pagamentos diferentes, aprovações após cancelamento e estados que exigem revisão bloqueiam movimentação automática do pedido e ficam sinalizados ao dono.

Homologar antes de ativar: pendente, aprovado, recusado, duplicado, assinatura inválida, alteração de valor, cancelamento, reembolso, disputa e falha de rede. Reembolsos/disputas não são executados automaticamente pela loja: tratar no provedor. Não há expiração automática de reservas; pedidos pendentes devem ser acompanhados/cancelados pelo dono nesta fase.

## WhatsApp / IA

Continuam desligados por pedido do dono. Ver `docs/AUTOMATION.md` para a ativação futura. Não é necessário ativá-los para validar a loja.

## Aceite antes da abertura pública

- [ ] PostgreSQL real: migrations, RLS, persistência e concorrência.
- [ ] Login do dono em HTTPS e CORS final.
- [ ] Pedido web e Flutter aparecendo no mesmo painel após reinício.
- [ ] Gateway homologado e webhook autenticado.
- [ ] Regra de retirada/entrega, trocas e dados da empresa confirmados.
- [ ] Imagens reais em URLs HTTPS de storage/CDN; upload de arquivo ainda não foi integrado.
- [ ] PWA instalada e atualizada em celulares reais.
- [ ] Monitoramento, backup e retenção de dados.
- [ ] Deploy e compra de aceitação ponta a ponta.
