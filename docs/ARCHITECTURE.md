# Arquitetura

## Visao Geral

```text
Web Next.js / TypeScript (loja e painel separados)
  -> HTTPS REST /api/v1
  -> Go HTTP handlers
  -> Application use cases
  -> Domain entities and policies
  -> Repository interfaces
  -> PostgreSQL/Supabase infrastructure
```

## Backend

- `domain`: entidades, value objects, estados e interfaces.
- `application`: DTOs e casos de uso.
- `infrastructure`: repositorios em memoria/PostgreSQL e gateways externos.
- `interfaces/http`: handlers, middleware, validacao e serializacao.

## Frontend

`web/` é a interface oficial, com loja pública e painel `/admin` autenticado. Chama a API Go; não acessa tabelas diretamente. Cálculos críticos, autorização, estados de pagamento e estoque ficam no servidor. `frontend/` (Flutter) está congelado para apps futuros, fora do CI e do lançamento atual.

Carrinho fica no dispositivo. Após criar o pedido, o navegador guarda o resumo e o token de acompanhamento. A API é a fonte dos dados atuais; a PWA armazena apenas a página offline e ícones, sem checkout offline nem cache de pedidos, preços ou estoque.

## Autenticacao e RBAC

JWT com expiracao, refresh token no roadmap e roles `CUSTOMER`, `ADMIN`, `SUPER_ADMIN` verificadas no backend.

Login atual: e-mail do dono e hash bcrypt configurados no backend. Sessão administrativa dura 2 horas e fica em `sessionStorage`; acompanhamento convidado usa token vinculado ao pedido com validade de 30 dias. Logout remove a sessão local; não revoga centralmente um JWT já emitido. Troca do segredo invalida todos os tokens e deve ser planejada. Supabase Auth não foi integrado; não substituir o login atual por inferência da spec02.

Login tem limite próprio de 10 tentativas por minuto por endereço da conexão, além do limite geral de 120 requisições/minuto. Atrás de proxy, esse endereço pode ser compartilhado; conferir regras do provedor antes da publicação. Não confiar em `X-Forwarded-For` arbitrário.

## Pagamento

`PaymentGateway` isola o provedor. Padrão: `disabled`; mock somente no desenvolvimento/testes. Existe adaptador Mercado Pago preparado anteriormente, preservado sem ativação/homologação. A spec03 exclui integração, sandbox e cobranças desta etapa. AbacatePay é apenas uma opção futura, sem escolha definitiva.

Pedido criado usa `PENDING_PAYMENT`; confirmação verificada permite `PAID`, depois `PROCESSING`, `SHIPPED`, `DELIVERED`. Cancelamento usa `CANCELLED`; reembolso usa `REFUNDED`. Não há status `EXPIRED` separado: o worker cancela a reserva vencida. Aprovação depois do cancelamento mantém o pedido cancelado e sinaliza `payment_review`; movimentação automática é bloqueada. Administração não confirma pagamento manualmente.

## Banco

PostgreSQL normalizado com constraints, indices, soft delete onde aplicavel, auditoria e eventos de webhook.

Migrations incrementais 001–006. O runner controla checksum e serializa execução. A API verifica as colunas exigidas antes de iniciar. Pedido e baixa de estoque usam uma transação: revalidam publicação/preço sob bloqueio, preservam estoque não negativo e registram movimento. IDs de produtos/variações são ordenados antes dos bloqueios. Repetição idêntica por chave retorna o pedido original; chave usada com cliente/itens diferentes é rejeitada, inclusive sob concorrência. Chave interna não aparece nas respostas JSON.

Reservas vencem em 24 horas; worker processa até 100 por rodada, ao iniciar e a cada minuto. Bloqueio do pedido é compartilhado com confirmação e cancelamento. Devolução e cancelamento são atômicos. Pagos e pedidos em revisão ficam excluídos da expiração.

Migration 006 audita produtos, variações, galeria, inventário, pedidos e dados comerciais. Triggers participam da transação original; falha reverte operação e auditoria. Ator autenticado usa configuração LOCAL da transação, sem vazamento entre conexões do pool; rotinas sem ator são `system`. Valores são limitados a metadados operacionais; não duplicar clientes, endereços, documentos, URLs, senhas ou tokens em `audit_logs`.

Memória é apenas demonstração de desenvolvimento; não oferece as mesmas garantias transacionais nem persistência. Produção/staging exigem PostgreSQL e não fazem fallback silencioso.

## Storage

Imagens ficam em storage externo/Supabase Storage. Banco guarda metadados e URLs otimizadas.

Upload é autorizado na API, aceita JPG/PNG até 5 MB/16 MP e reencodifica em JPEG com nome aleatório. Supabase opcional usa chave apenas do servidor; sem configuração remota mantém o armazenamento local em volume persistente. Falha remota não grava silenciosamente em disco. Bucket de catálogo pode ter leitura pública; escrita permanece privada. Provedor real ainda não homologado.

## Infraestrutura

Frontend preparado para Vercel. Backend preparado para Cloud Run, Railway, Render, VPS ou outro host Go.

Go mínimo de correção: 1.26.10, também fixado no Dockerfile; CI lê `go.mod`. CI executa build/teste/race/vet/govulncheck de Go com PostgreSQL e build/TypeScript/Playwright/auditoria npm da web. Execução remota no GitHub e build da imagem Docker ainda precisam de evidência; preparação local não é deploy.
