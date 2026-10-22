Atualização de precedência — spec03 (21/10/2026): `docs/LANCAMENTO.md` continua como fonte única. Web Next.js/Go permanecem oficiais; Flutter congelado. Supabase Auth não substitui o JWT/bcrypt existente nesta etapa. Pagamentos, inclusive sandbox Mercado Pago, passam a fase futura autorizada; preservar o adaptador existente sem integrar/ativar outro provedor. AbacatePay é apenas opção a avaliar. Estado atual, responsáveis e evidências estão no documento de lançamento. O pedido documental original abaixo fica preservado como histórico; sua restrição “apenas documento” não limita as correções autorizadas pela spec03.

Crie o arquivo `docs/LANCAMENTO.md` na raiz do projeto, em português do Brasil,
que será a fonte única de verdade para o lançamento da loja.

Contexto:
- Web oficial (loja + painel do dono): Next.js + TypeScript em `web/`, na Vercel.
- API oficial: Go em `backend/`. Banco, Auth e Storage: Supabase/PostgreSQL.
- Flutter (`frontend/`): CONGELADO, reservado para os apps mobile futuros.
  Não recebe features, não entra em CI nem em checklist de lançamento.

Estrutura obrigatória do arquivo:
1. Decisão de arquitetura (o contexto acima, em poucas linhas).
2. Escopo de lançamento: lista fechada do que entra.
3. Caminho crítico, em ordem, cada item com checkbox, critério de pronto
   e status (validado de verdade / apenas preparado / pendente):
   a. Migrations e testes de repositório contra PostgreSQL real
   b. RLS ativada em todas as tabelas, sem policies públicas
   c. Upload de imagens no Supabase Storage via API Go
   d. Expiração das reservas de estoque de pedidos não pagos
   e. Decisões do dono: cidade, retirada/entrega, frete, dados comerciais
   f. Mercado Pago em sandbox: aprovado, recusado, pendente, cancelado,
      webhook duplicado
   g. Deploy do backend Go, variáveis de produção e CORS para a Vercel
   h. Compra de aceitação ponta a ponta
4. Fora do escopo (Fase 2): apps Flutter, WhatsApp/IA, envio automático de
   e-mail/WhatsApp, frete por distância/IBGE, refresh token, reembolso e
   disputa avançados, cupons avançados, relatórios.
5. Roteiro de aceitação final: passo a passo para cadastrar produto com foto
   no painel, comprar na loja, pagar, ver o pedido e mudar o status no painel.
6. Riscos conhecidos e dependências externas (credenciais, decisões do dono).

Regras:
- Não altere código, apenas crie o documento.
- Não invente status: use o que consta em TASKS.md, docs/LOCAL_READY.md e
  docs/DEPLOY.md.
- No `TASKS.md`, adicione apenas uma linha apontando para `docs/LANCAMENTO.md`.
- Seja objetivo, sem texto de enchimento.
