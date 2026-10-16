# Arquitetura

## Visao Geral

```text
Flutter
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

Flutter usa componentes de apresentacao e chama a API. Calculos criticos, autorizacao, pagamento e estoque ficam fora do cliente.

## Autenticacao e RBAC

JWT com expiracao, refresh token no roadmap e roles `CUSTOMER`, `ADMIN`, `SUPER_ADMIN` verificadas no backend.

## Pagamento

`PaymentGateway` isola provedores como Stone, Pagar.me, Mercado Pago e PicPay. Desenvolvimento usa `MockPaymentGateway`.

## Banco

PostgreSQL normalizado com constraints, indices, soft delete onde aplicavel, auditoria e eventos de webhook.

## Storage

Imagens ficam em storage externo/Supabase Storage. Banco guarda metadados e URLs otimizadas.

## Infraestrutura

Frontend preparado para Vercel. Backend preparado para Cloud Run, Railway, Render, VPS ou outro host Go.
