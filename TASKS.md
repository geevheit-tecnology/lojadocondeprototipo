# Situação vigente — spec03, 21/10/2026

Critérios e evidências: [docs/LANCAMENTO.md](docs/LANCAMENTO.md). Checkpoints anteriores abaixo são históricos quando houver divergência.

## Concluído localmente

- [x] Preservar alterações locais e validar baseline: Go/race e build Next aprovados; 21 testes de navegador aprovados antes das correções.
- [x] Proteger repetição do checkout por comparação de cliente/itens, inclusive em concorrência; remover chave interna das respostas. Aceite: repetição idêntica funciona e colisão não devolve dados/token.
- [x] Revalidar preço/publicação dentro da transação e revisão financeira no repositório. Aceite: catálogo antigo é recusado e última unidade não é vendida duas vezes.
- [x] Criar auditoria transacional incremental 006 com ator e metadados sem dados pessoais. Aceite: rollback não deixa auditoria falsa e pool não reaproveita identidade.
- [x] Impedir overflow monetário e limitar preço de variação ao mesmo teto de produto. Aceite: valores extremos rejeitados nos testes.
- [x] Limitar login a 10 tentativas/minuto por endereço da conexão e impedir cache de respostas da API.
- [x] Atualizar Go mínimo/Docker para 1.26.10 após alertas da biblioteca padrão; scanner sem vulnerabilidades alcançáveis e npm produção sem avisos.
- [x] Adicionar regressões de timeout de CEP, retry de checkout, acesso indevido e PDF com nomes longos.

## Em validação

- [ ] Concluir regressão final Go/PostgreSQL, build/vet, TypeScript/build e 23 cenários de navegador; registrar resultados em LANCAMENTO.
- [ ] Concluir documentação de entrega, responsáveis e limites de homologação.

## Pendências externas para lançamento

- [ ] Dono: endereço completo, contatos/documento, horários de retirada, entrega/frete, trocas e textos de privacidade/termos.
- [ ] Responsável técnico + dono: Supabase definitivo, migrations/permissões, Storage, backups/recuperação e monitoramento com evidências.
- [ ] Responsável técnico: CI remoto, publicação autorizada e aceite no ambiente final; celulares físicos ainda não verificados.

## Fase futura

- [ ] Escolher/homologar gateway somente em etapa autorizada; não pedir credenciais agora. Mercado Pago existente preservado/desligado; AbacatePay sem compromisso.
- [ ] Apps Flutter, WhatsApp/IA, envios automáticos, refresh/revogação central de sessão e demais evoluções da Fase 2.

---

# Histórico — entrega de 16/10/2026 e complementos anteriores

Fonte única de verdade para o lançamento: [docs/LANCAMENTO.md](docs/LANCAMENTO.md).

## Complemento local — 21/10/2026

- [x] Integrar consulta gratuita ViaCEP aos dados comerciais dos recibos e ao endereço opcional do cliente no checkout, com cidade/UF, confirmação manual e tratamento de falhas.
- [x] Registrar origem São Paulo/SP confirmada pelo dono; destino preenchido por CEP. Endereço completo e política de entrega/frete continuam pendentes.
- [x] Preservar upload local e adicionar adaptador Supabase Storage via API Go autenticada, com configuração opcional e testes HTTP (provedor real ainda não homologado).
- [x] Criar migration 005 e expiração transacional de reservas não pagas após 24 horas, com proteção contra concorrência e aprovação tardia.
- [x] Validar migrations 001–005 e testes de repositórios em PostgreSQL 17 isolado, incluindo estoque, pagamentos e RLS sem policies públicas.
- [x] Validar Go com detector de concorrência, `go vet`, TypeScript, build Next e 17 testes de navegador.
- [x] Retirar Flutter do CI, mantendo o app congelado para a Fase 2.
- [ ] Aplicar migrations no Supabase final e homologar Storage, Mercado Pago e compra publicada; confirmar regras comerciais com o dono.

Este bloco é a situação atual; o checklist `sprit001` abaixo é histórico e contém telas/rotas da implementação anterior que não existem no Next atual. O aceite atualizado está em `docs/LOCAL_READY.md` e `docs/DEPLOY.md`.

- [x] Remover emissão pública de token admin em produção e criar login do dono com hash bcrypt.
- [x] Usar PostgreSQL na inicialização quando configurado; impedir fallback silencioso em produção.
- [x] Criar runner de migrations e corrigir IDs UUID, persistência de clientes do pedido, itens, imagens e variações.
- [x] Validar variante, quantidade, preço e disponibilidade no servidor; ignorar frete/desconto enviados pelo cliente.
- [x] Preparar reserva/devolução transacional de estoque e idempotência concorrente em PostgreSQL.
- [x] Conectar catálogo, checkout, pedidos e administração web à API.
- [x] Preparar Flutter web, carrinho persistente, checkout via API e acompanhamento protegido.
- [x] Preparar PWA Next: manifest, ícones, instalação, atualização e tela offline.
- [x] Preparar adaptador Mercado Pago hospedado e webhook autenticado com conferência de valor/referência.
- [x] Sinalizar pagamento duplicado/tardio ou estado que precisa de revisão; bloquear movimentação automática desse pedido.
- [x] Preparar WhatsApp oficial, fila persistente, Gemini opcional, limite diário e fallback sem IA.
- [x] Manter WhatsApp/IA desativados por pedido do dono, inclusive no banco.
- [x] Criar painel de acompanhamento de uso/falhas e solicitações de atendimento humano.
- [x] Validar Go, Flutter e builds locais; criar testes Chrome para checkout, painel e PWA.
- [x] Preparar Docker, compose de desenvolvimento e pipeline CI (ainda não executado no GitHub).
- [ ] Executar testes PostgreSQL e migrations com banco real/local ligado (Docker estava desligado).
- [ ] Definir cidade, retirada, política de entrega, frete e dados comerciais.
- [ ] Homologar gateway com credenciais de teste e cenários financeiros reais.
- [ ] Integrar upload de imagens em storage (por enquanto o admin aceita URL HTTPS).
- [ ] Implementar expiração segura das reservas pendentes e fluxo operacional de reembolsos/disputas.
- [ ] Validar instalação/atualização da PWA em celulares reais.
- [ ] Validar regras de privacidade, retenção, monitoramento e backup.
- [ ] Configurar credenciais e habilitar WhatsApp/IA somente após validação explícita do dono.
- [ ] Publicar backend/banco/frontend e executar compra de aceitação ponta a ponta.

## Recibos — complemento em 16/10/2026

- [x] Gerar PDF com logo, cliente, produtos, quantidades e valores do servidor.
- [x] Diferenciar resumo pendente de recibo confirmado; identificar documento não fiscal.
- [x] Disponibilizar PDF no checkout e em Meus pedidos.
- [x] Restringir JSON/TXT ao dono, inclusive no backend.
- [x] Criar dados comerciais editáveis no painel.
- [x] Preparar compartilhamento manual do PDF e adaptadores de envio por e-mail/WhatsApp, desligados por padrão.
- [x] Criar migration 004 de controle de repetição dos envios.
- [ ] Homologar migration 004 e envio com provedores reais após validação do dono.
- [x] Manter frete por distância/IBGE fora desta etapa, conforme pedido do dono.

---

# Checklist Mestre - sprit001

Legenda:

- [x] Concluido e validado quando aplicavel.
- [~] Iniciado, mas ainda incompleto.
- [ ] Pendente.

## FASE 1 - Produto, Arquitetura e Padroes

- [x] Criar `docs/PRD.md` com visao, problema, usuarios, objetivos, historias, requisitos, aceite, metricas e riscos.
- [x] Criar `docs/ARCHITECTURE.md` com fluxo Flutter -> API Go -> services/use cases -> repositorios -> PostgreSQL/Supabase.
- [x] Criar `docs/RULES.md` com regras obrigatorias de seguranca, pagamentos, estoque, auditoria e separacao de responsabilidades.
- [x] Criar `docs/DESIGN.md` com design system, cores, tipografia, componentes e responsividade.
- [x] Criar `docs/openapi.yaml` com endpoints REST iniciais.
- [x] Criar `docs/LOCAL_READY.md` separando pronto local de integracoes finais.
- [x] Criar `README.md` com estrutura e comandos principais.
- [x] Criar `.gitignore` para caches, builds e secrets.
- [x] Criar checklist de acompanhamento em `TASKS.md`.

## FASE 2 - Banco de Dados / Supabase PostgreSQL

- [x] Criar migracao inicial em `migrations/001_initial_schema.sql`.
- [x] Criar tabelas principais: users, customers, admins, products, categories, variants, images, inventory, carts, orders, payments, shipping, coupons, banners, settings, webhooks e audit_logs.
- [x] Criar PKs, FKs, checks, unique constraints e indices iniciais.
- [~] Validar migracao contra PostgreSQL/Supabase real.
- [ ] Adicionar RLS minima para tabelas expostas com Supabase.
- [ ] Separar policies por roles CUSTOMER, ADMIN e SUPER_ADMIN.
- [ ] Criar seed de desenvolvimento seguro.
- [ ] Criar migrations incrementais para ajustes apos primeira validacao real.

## FASE 3 - Backend Go

- [x] Criar modulo Go em `backend/`.
- [x] Criar API em `cmd/api`.
- [x] Criar camadas `domain`, `application`, `infrastructure` e `interfaces/http`.
- [x] Criar entidade Produto com variacoes, imagens e preco efetivo.
- [x] Criar entidade Pedido com calculo de totais.
- [x] Criar maquina de estados inicial de pedido.
- [x] Criar abstracao `PaymentGateway`.
- [x] Criar `MockPaymentGateway`.
- [x] Criar repositores em memoria para desenvolvimento.
- [x] Criar endpoint `GET /api/v1/health`.
- [x] Criar endpoint `GET /api/v1/products`.
- [x] Criar endpoint `GET /api/v1/products/{slug}`.
- [x] Criar endpoint `POST /api/v1/orders`.
- [x] Criar endpoint `POST /api/v1/payments`.
- [x] Criar endpoint `POST /api/v1/webhooks/payment`.
- [x] Criar envelope padronizado de sucesso/erro sem stack trace.
- [x] Criar logs estruturados basicos de request.
- [x] Testar backend com `go test ./...`.
- [x] Implementar idempotencia inicial de pedido e webhook.
- [~] Trocar repositorios em memoria por PostgreSQL.
- [ ] Criar repository tests com banco real/local.
- [x] Implementar auth JWT.
- [ ] Implementar refresh token.
- [x] Implementar middleware RBAC.
- [x] Implementar rate limiting.
- [x] Implementar CORS configuravel por ambiente.
- [x] Implementar validacao robusta de request DTOs.
- [ ] Implementar auditoria em alteracoes administrativas.
- [ ] Implementar baixa de estoque transacional.
- [ ] Implementar movimentos de estoque para venda, ajuste, cancelamento e devolucao.
- [x] Implementar cupons e regras de desconto.
- [x] Implementar shipping provider manual.
- [ ] Implementar consulta CEP por provider abstraido.
- [ ] Implementar gateway real futuro sem acoplar regra de negocio.

## FASE 4 - Frontend Flutter

- [x] Criar app Flutter em `frontend/`.
- [x] Criar tema visual inicial alinhado ao design system.
- [x] Criar tela de catalogo.
- [x] Criar busca local inicial.
- [x] Criar card de produto.
- [x] Criar detalhe de produto com variacoes.
- [x] Criar carrinho local inicial.
- [x] Criar checkout base com dados, endereco e metodo de pagamento.
- [x] Criar widget test inicial.
- [x] Validar Flutter localmente quando SDK/cache permitir.
- [~] Conectar Flutter a API Go.
- [x] Criar camada de API client.
- [x] Criar DTOs e mappers no Flutter.
- [~] Criar estados de loading, empty e error.
- [ ] Criar paginacao/lazy loading de catalogo.
- [x] Criar debounce na pesquisa.
- [ ] Criar carrinho persistente via API.
- [ ] Criar checkout real com pedido convidado.
- [x] Criar tela de confirmacao de pedido local.
- [x] Criar tela de acompanhamento por token.
- [ ] Criar rotas web: `/`, `/produtos`, `/categoria/:slug`, `/produto/:slug`, `/carrinho`, `/checkout`, `/pedido/:token`.
- [ ] Criar metadados/estrategia para URLs compartilhaveis.
- [ ] Criar testes widget adicionais.
- [ ] Criar testes de integracao Flutter.

## FASE 4B - Web Cliente Unico (React/Next/TypeScript)

- [x] Criar web preview publicavel para cliente unico em Vanilla JS.
- [x] Excluir codigo antigo HTML/CSS/JavaScript da raiz e remover `vanilla-preview/`.
- [x] Recriar projeto Next.js com React e TypeScript no diretorio `web/`.
- [x] Portar base visual e rotas principais para React (`/`, `/checkout`, `/pedidos`, `/admin`).
- [x] Implementar estado global de carrinho com Typescript.
- [x] Criar tipos estritos para `Product`, `CartItem` e `Order`.
- [x] Validar `npm run typecheck` e `npm run build` no app React/Next.
- [ ] Reimplementar logica de checkout e interacao com o backend/banco de dados real quando o backend persistente estiver pronto.
- [ ] Preparar o proximo deploy oficial da versao React/Next na Vercel.

## FASE 5 - Admin

- [x] Criar rota `/admin`.
- [~] Criar login administrativo.
- [ ] Proteger admin por auth e RBAC.
- [x] Criar dashboard com vendas, pedidos, faturamento, ticket medio, produtos, estoque baixo e pedidos pendentes.
- [~] Criar `/admin/produtos`.
- [~] Criar `/admin/produtos/novo`.
- [~] Criar CRUD de produtos.
- [ ] Criar CRUD de variacoes.
- [~] Criar upload de imagens para storage.
- [ ] Criar controle de publicacao/desativacao.
- [ ] Criar alteracao de preco.
- [ ] Criar alteracao de estoque com movimento.
- [x] Criar `/admin/pedidos`.
- [x] Criar visualizacao de pedido.
- [~] Permitir atualizacao manual apenas com transicao valida.
- [ ] Criar `/admin/clientes`.
- [x] Criar `/admin/estoque`.
- [x] Criar `/admin/cupons`.
- [x] Criar `/admin/configuracoes`.

## FASE 6 - Pagamentos

- [x] Criar arquitetura de pagamento desacoplada.
- [x] Criar mock de pagamento para desenvolvimento.
- [x] Criar webhook com validacao de assinatura.
- [x] Criar base de idempotencia para webhook.
- [ ] Criar fluxo PIX completo com QR Code, copia e cola, expiracao e status.
- [ ] Criar fluxo cartao com tokenizacao externa.
- [ ] Garantir que nenhum dado sensivel de cartao seja armazenado.
- [ ] Criar testes de pagamento aprovado, recusado, pendente e cancelado.
- [ ] Criar testes de webhook duplicado.
- [ ] Integrar gateway real somente em ambiente apropriado.

## FASE 7 - Performance, Imagens e Storage

- [ ] Configurar storage para imagens.
- [~] Criar fluxo de upload.
- [ ] Criar compressao/otimizacao de imagem.
- [ ] Criar thumbnails.
- [ ] Garantir que imagem nao seja salva diretamente no PostgreSQL.
- [ ] Implementar cache de catalogo onde fizer sentido.
- [ ] Garantir que catalogo nao carregue tudo de uma vez.
- [ ] Revisar indices de busca e listagem.

## FASE 8 - Seguranca, LGPD e Observabilidade

- [x] Documentar regra de nao expor `SERVICE_ROLE_KEY` no Flutter.
- [x] Documentar minimizacao LGPD.
- [~] Logs estruturados basicos.
- [x] Criar validacao completa de env vars obrigatorias.
- [ ] Criar logs sem senha, CVV, tokens sensiveis ou cartao completo.
- [ ] Criar audit logs reais.
- [ ] Criar politica de exclusao/minimizacao de dados.
- [ ] Criar protecao HTTPS no ambiente de deploy.
- [ ] Criar monitoramento basico de erros.
- [ ] Criar health/readiness endpoints separados se necessario.

## FASE 9 - Testes

- [x] Criar testes unitarios de dominio de pedido.
- [x] Criar teste de idempotencia de pedido.
- [x] Executar `go test ./...` com sucesso usando cache local.
- [x] Criar teste Flutter inicial.
- [x] Resolver validacao Flutter no ambiente local/cache para `flutter analyze` e `flutter test`.
- [ ] Configurar plataforma web do Flutter se este app passar a ser publicado pelo Flutter (`flutter create . --platforms web`).
- [x] Criar testes de API handlers.
- [ ] Criar testes de repositorios PostgreSQL.
- [ ] Criar testes de produto.
- [ ] Criar testes de carrinho.
- [~] Criar testes de checkout.
- [ ] Criar testes de cupom.
- [ ] Criar testes de estoque.
- [ ] Criar testes de admin/RBAC.
- [ ] Criar testes de webhook.

## FASE 10 - Deploy e CI/CD

- [ ] Inicializar Git se o usuario quiser versionar esta pasta.
- [ ] Criar pipeline de lint/test backend.
- [ ] Criar pipeline de build/test Flutter.
- [ ] Preparar variaveis `development`, `staging` e `production`.
- [x] Preparar deploy frontend web.
- [ ] Preparar deploy backend Go.
- [ ] Configurar banco Supabase de staging/producao.
- [ ] Validar CORS por ambiente.
- [x] Gerar build web.
- [x] Publicar somente com autorizacao explicita.
- [x] Vincular projeto local ao Vercel como `geevheits-projects/loja-do-conde`.
- [x] Criar `docs/DEPLOY.md` com comandos de preview e producao.
- [x] Publicar Vercel READY em `https://loja-do-conde.vercel.app`.
- [x] Atualizar producao com loja publica, `/pedido` e `/admin`.

## FASE 11 - Etapas externas manuais finais

- [x] Documentar etapas externas em `docs/EXTERNAL_MANUAL.md`.
- [ ] Aplicar migrations no Supabase manualmente.
- [ ] Configurar Storage real manualmente.
- [ ] Configurar gateway de pagamento em homologacao manualmente.
- [ ] Configurar variaveis de producao manualmente.
- [ ] Fazer deploy final com backend persistente.

## Bloqueios / Observacoes

- [ ] Flutter local falhou por permissao no cache do SDK: `engine.stamp: Operation not permitted`.
- [ ] `dart format` falhou no runtime local com `cpuinfo_macos.cc: 42: error: unreachable code`.
- [x] Backend foi validado com cache local: `GOCACHE=/Users/getulio/workspace/Lojadoconde/.cache/go-build go test ./...`.
- [x] Repositorios PostgreSQL compilam por interface, mas ainda nao foram validados contra banco real.
- [x] Admin inicial possui endpoints protegidos para criar, editar e arquivar produtos via API.
