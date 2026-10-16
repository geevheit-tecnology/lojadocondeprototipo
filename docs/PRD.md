# PRD - Loja do Conde

## Product Vision

Permitir que uma loja venda roupas, perfumes e acessorios por um link compartilhavel, com compra simples para clientes e operacao segura para administradores.

## Problem

Pequenos varejistas precisam vender online sem depender de mensagens manuais para catalogo, estoque, pedido e pagamento.

## Target Users

- Cliente comprador mobile-first.
- Administrador da loja.
- Operador de pedidos e estoque.

## Goals

- Catalogo pesquisavel e paginado.
- Carrinho e checkout como convidado.
- API backend como fonte de regras de negocio.
- Pagamento preparado para PIX e cartao via gateway abstrato.
- Painel administrativo protegido.

## Non Goals

- Marketplace multi-loja no sprint inicial.
- Pagamento real em desenvolvimento.
- ERP completo ou emissao fiscal.

## User Stories

- Como cliente, quero buscar produtos e ver variacoes antes de comprar.
- Como cliente, quero comprar sem cadastro obrigatorio.
- Como administrador, quero criar produtos, variacoes e estoque.
- Como operador, quero acompanhar pedidos e atualizar status validos.

## Functional Requirements

- Listagem publica de produtos com paginacao e filtros.
- Detalhe por slug.
- Carrinho com subtotal, frete, desconto e total.
- Criacao de pedido idempotente.
- Pagamento via gateway abstrato.
- Webhook com assinatura e idempotencia.
- Admin com RBAC.

## Non Functional Requirements

- Sem secrets no frontend.
- Logs estruturados sem dados sensiveis.
- LGPD por minimizacao de dados.
- API versionada em `/api/v1`.
- PostgreSQL normalizado com indices.

## Acceptance Criteria

- Backend compila e possui testes de regras de pedido, estoque e pagamento mock.
- Schema inicial cria tabelas essenciais e constraints.
- Flutter possui navegacao base mobile-first.
- Documentacao de arquitetura, regras, design e API existe.

## Metrics

- Taxa de conversao do checkout.
- Pedidos pagos por dia.
- Abandono de carrinho.
- Tempo medio de resposta da API.
- Produtos com estoque baixo.

## Risks

- Acoplamento indevido ao gateway de pagamento.
- Exposicao de chave service role no cliente.
- Confirmacao de pagamento confiando no frontend.
- Estoque baixado em duplicidade por webhook repetido.

## Future Improvements

- Melhor Envio/Correios.
- Cupons avancados.
- Recuperacao de carrinho.
- App Android/iOS publicado.
- Observabilidade com tracing distribuido.
