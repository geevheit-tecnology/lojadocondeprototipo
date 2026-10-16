# Regras Obrigatorias

- Flutter nao acessa tabelas sensiveis nem executa regra critica de negocio.
- API Go e responsavel por autorizacao, consistencia, pagamento e estoque.
- Domain nao depende de HTTP, PostgreSQL, Supabase ou Flutter.
- Secrets ficam apenas no servidor e no provedor de deploy.
- Todo pagamento e confirmado pelo backend a partir de gateway ou webhook valido.
- Todo webhook deve ser idempotente.
- Toda baixa de estoque gera `inventory_movements`.
- Toda alteracao administrativa critica gera `audit_logs`.
- Nunca armazenar CVV ou numero completo de cartao.
- Erros ao cliente seguem envelope padrao e nunca incluem stack trace.
