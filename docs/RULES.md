# Regras Obrigatorias

- Next.js acessa a API Go e não acessa tabelas sensíveis diretamente. Flutter está congelado, fora do lançamento atual.
- API Go e responsavel por autorizacao, consistencia, pagamento e estoque.
- Domain nao depende de HTTP, PostgreSQL, Supabase ou Flutter.
- Secrets ficam apenas no servidor e no provedor de deploy.
- Todo pagamento e confirmado pelo backend a partir de gateway ou webhook valido.
- Todo webhook deve ser idempotente.
- Toda baixa de estoque gera `inventory_movements`.
- Toda alteracao administrativa critica gera `audit_logs`.
- Nunca armazenar CVV ou numero completo de cartao.
- Erros ao cliente seguem envelope padrao e nunca incluem stack trace.

## Complemento spec03

- Pagamentos são fase futura: preservar adaptadores, não ativar gateway, sandbox ou cobrança nesta etapa. Retorno do navegador e ação administrativa não confirmam pagamento.
- Repetição de checkout exige os mesmos dados de cliente e itens; colisão retorna 409 sem pedido/token. A chave não é exposta em respostas.
- Publicação e preço são revalidados dentro da transação de estoque; pedido em revisão é bloqueado também no repositório, não só no handler.
- Valores monetários usam centavos inteiros com limites e proteção contra overflow.
- Expiração corresponde a cancelamento após 24 horas; devolução é única e atômica. Aprovação tardia exige revisão, sem reativação automática.
- Auditoria operacional da migration 006 contém identificador do ator, campos alterados e metadados permitidos. Sem duplicar dados pessoais, chaves e payloads privados. Não representa um log inviolável/certificado.
- API usa `Cache-Control: no-store`; fotos públicas imutáveis mantêm sua política própria. Documento de cliente exige autorização do pedido; JSON/TXT continuam exclusivos do dono.
- Tokens de pedido são segredos de acesso ao acompanhamento. Carrinho/resumos/tokens no dispositivo exigem cuidado em aparelho compartilhado; retenção e textos de privacidade continuam sujeitos à decisão do dono.
- Serviço de CEP ajuda a preencher; não comprova identidade ou endereço. Falha/timeout mantém edição manual, sem ativar frete ou entrega.
- Nunca afirmar homologação de Supabase/Storage, backup, instalação em aparelho real ou pagamento com base apenas em testes locais/mocks.
