# Lançamento — Loja do Conde

Fonte única de verdade para o lançamento. Atualizada em 21/10/2026 com a implementação e as validações locais desta etapa. A base anterior está em `TASKS.md`, `docs/LOCAL_READY.md` e `docs/DEPLOY.md`. Validações locais não comprovam operação em produção.

## Checkpoint spec03 — diagnóstico e execução

Estado inicial preservado: alterações locais das etapas anteriores, sem commit/push/deploy. Baseline desta rodada: `go test -race ./...` aprovado (PostgreSQL pulado sem `TEST_DATABASE_URL`), `npm run build` aprovado; navegador em execução. Arquitetura real: Next.js/PWA → API Go → repositórios PostgreSQL; JWT/bcrypt no backend. Flutter congelado. Supabase remoto, dispositivos físicos e backups externos não verificados.

| Prioridade / objetivo | Evidência e solução mínima | Arquivos / risco | Aceite / situação |
|---|---|---|---|
| P0 — proteger repetição do checkout | Busca por chave retorna pedido sem comparar cliente/itens; chave também aparece no JSON. Comparar solicitação nos caminhos sequencial/concorrente e omitir a chave nas respostas. | domínio, serviço e repositórios de pedido; compatibilidade de repetição idêntica deve ser mantida | Repetição idêntica preserva pedido; colisão rejeitada sem dados/token. Em andamento. |
| P0 — manter consistência na gravação | Validação de publicação/preço ocorre antes da transação; revalidar sob bloqueio ao reservar estoque e impedir movimentação de pedido em revisão no repositório. | repositório PostgreSQL; risco de concorrência exige teste real | Última unidade vendida uma vez; edição concorrente não aceita preço/status antigo. Em andamento. |
| P1 — auditoria sem dados pessoais | `audit_logs` existe, mas gravações administrativas não o alimentam. Registrar metadados e ator na mesma transação, sem contatos, endereços, tokens ou senhas. | migration incremental e contexto/transactions; não aplicar remotamente | Operação crítica deixa rastro; rollback não deixa rastro de operação desfeita. Em andamento. |
| P1 — limites monetários | Preço de variação não tem o teto do produto; cálculo inteiro não verifica overflow. Aplicar limites e rejeitar overflow. | domínio e serviço administrativo; preservar centavos e contratos | Testes de limites/extremos aprovados. Em andamento. |
| P1 — completar regressão | Falta teste de timeout de CEP e cobertura explícita de colisões/privacidade. Adicionar cenários de falha e acesso negado. | testes Go/PostgreSQL/navegador | Build e suíte final aprovados; mocks identificados. Em andamento. |
| P1 — corrigir documentação vigente | Arquitetura ainda descreve Flutter como principal; spec02 exige gateway sandbox, enquanto spec03 final proíbe integração nesta fase. Atualizar escopo, decisões e evidências. | docs, spec02 e TASKS; sem remover adaptador existente | Pagamentos futuros e dependências externas explícitos. Em andamento. |

Pagamentos: nesta etapa não integrar, ativar nem homologar gateway; não pedir credenciais nem criar cobranças. O trecho “Fase 4 — Mercado Pago/sandbox” da spec03 conflita com 6.3/7.12/instrução final; prevalece a exclusão explícita de pagamentos. AbacatePay é apenas opção futura, sem escolha de fornecedor. Tokens de sessão atuais expiram; logout local não é revogação central. Esse limite será documentado sem migração de autenticação.

Retomada segura: concluir as tarefas acima, registrar comandos/resultados, atualizar critérios locais e deixar produção/serviços reais como pendentes. Este checkpoint não representa lançamento.

## 1. Decisão de arquitetura

- Web oficial: Next.js + TypeScript em `web/`, com loja e painel do dono separados, hospedada na Vercel.
- API oficial: Go em `backend/`. Banco, Auth e Storage: Supabase/PostgreSQL. O login do dono atualmente preparado usa JWT e hash bcrypt na API; a adoção de Supabase Auth não está comprovada nas fontes.
- O navegador acessa a API Go; credenciais privadas ficam no backend.
- Flutter em `frontend/` está **congelado**, reservado aos apps mobile futuros. Não recebe features e fica fora do CI e do checklist de lançamento. Referências anteriores a Flutter web nos documentos de origem são históricas.

## 2. Escopo fechado do lançamento

- Catálogo com produtos, fotos, variações, preços e disponibilidade reais.
- Carrinho persistente no dispositivo, checkout convidado e cálculo de valores no servidor.
- Pedidos persistidos em PostgreSQL, reserva transacional de estoque, cancelamento e expiração segura das reservas não pagas.
- Login do dono e painel para produtos, fotos via Storage/API Go, estoque, pedidos, transições válidas e dados comerciais.
- Mercado Pago Checkout Pro hospedado, homologado em sandbox antes da ativação em produção.
- Acompanhamento protegido por token; PDF de resumo do pedido e recibo não fiscal após pagamento confirmado. JSON/TXT restritos ao dono.
- Consulta gratuita de CEP pelo ViaCEP para endereço comercial dos recibos e endereço opcional do cliente, com cidade/UF e edição manual; sem ativar entrega ou frete.
- Retirada e eventual entrega somente conforme política aprovada pelo dono.
- Web/PWA em HTTPS, API publicada, RLS, CORS, monitoramento, backup e retenção definidos.

## 3. Caminho crítico

Checkbox marcado exige critério de pronto comprovado no ambiente indicado. **Apenas preparado** indica implementação sem homologação externa; **pendente** indica trabalho ou decisão ainda em aberto. Itens validados localmente continuam sujeitos ao aceite no Supabase e no ambiente publicado.

- [ ] **a. Migrations e testes de repositório contra PostgreSQL real — validado de verdade localmente; Supabase pendente.** Migrations 001–005 e testes de repositório passaram em PostgreSQL 17 temporário, com concorrência, idempotência, cancelamento e hidratação de dados. **Pronto para lançamento quando:** aplicar e verificar migrations no banco final, repetir os testes em ambiente apropriado e comprovar persistência após reinício da API publicada.
- [ ] **b. RLS em todas as tabelas, sem policies públicas — validado de verdade localmente; Supabase pendente.** Teste verifica RLS em todas as tabelas criadas pelas migrations, ausência de policies e bloqueio de leitura dos dados de configuração para role sem privilégios mesmo com SELECT concedido. **Pronto para lançamento quando:** repetir a verificação no banco final e validar o acesso privado da API. Não distribuir credenciais privilegiadas ao navegador.
- [ ] **c. Upload de imagens no Supabase Storage via API Go — apenas preparado para o provedor real.** Upload autenticado já existe no painel; adaptador Supabase adicionado, preservando armazenamento local. Testes HTTP validam JPEG reencodificado, contrato de envio e falhas sem vazamento de detalhes privados. **Pronto quando:** configurar bucket público de fotos e credenciais privadas da API, enviar foto pelo painel ao Supabase real e conferir persistência/exibição após reinício. Ver configuração em `DEPLOY.md`.
- [x] **d. Expiração das reservas de pedidos não pagos — validado de verdade em PostgreSQL local.** Migration 005 define vencimento em 24 horas e dá esse período de tolerância aos pedidos existentes; worker processa até 100 pedidos por minuto e ao iniciar a API. Testes confirmam devolução única, repetição/concorrência, exclusão de pedidos pagos/em revisão e pagamento tardio sinalizado. A disputa entre pagamento e expiração mantém estoque coerente. **Critério local atendido:** cancelamento e devolução atômicos sob o mesmo bloqueio do pagamento. Aplicação da migration e aceite no ambiente final seguem nos itens a/g/h; prazo operacional sujeito à confirmação do dono.
- [ ] **e. Decisões do dono — parcialmente definido.** Origem confirmada: São Paulo/SP; destino/endereço consultado pelo CEP. Endereço completo da loja, retirada/entrega, região, frete, contatos e dados comerciais ainda precisam de definição; padrão preparado é retirada sem frete. **Pronto quando:** dono confirmar essas regras e a política de trocas, e os dados estiverem coerentes no checkout, painel e PDF.
- [ ] **f. Mercado Pago sandbox — apenas preparado.** Adaptador e webhook preparados; provedor desativado por padrão. **Pronto quando:** aprovado, recusado, pendente, cancelado e webhook duplicado forem homologados, com evidências de status, valores e estoque; duplicidade não pode duplicar efeitos. Validar também assinatura inválida, referência/valor divergente e aprovação tardia. Retorno do navegador não confirma pagamento.
- [ ] **g. Deploy Go, variáveis de produção e CORS/Vercel — apenas preparado.** Docker e configurações descritos; nenhum novo deploy comprovado nas fontes. **Pronto quando:** API publicada com PostgreSQL persistente, segredos e login do dono configurados, HTTPS, health/readiness aprovados e CORS restrito aos domínios finais; Vercel com raiz `web` e `NEXT_PUBLIC_API_BASE_URL` correta. Confirmar versão publicada, backup e monitoramento. Produção não aceita mock nem fallback para memória.
- [ ] **h. Compra de aceitação ponta a ponta — pendente.** Testes locais do navegador usam API simulada. **Pronto quando:** roteiro abaixo passar na web publicada e na API/banco reais, com pagamento de teste homologado e evidências de pedido, webhook, estoque, PDF e painel; validar instalação/atualização da PWA em celulares reais antes da abertura.

## 4. Fora do escopo — Fase 2

- Apps Flutter.
- WhatsApp/IA e envio automático de e-mail/WhatsApp; permanecem desligados.
- Frete por distância/IBGE.
- Refresh token.
- Reembolso e disputa avançados; tratamento operacional no provedor precisa estar definido.
- Cupons avançados e relatórios.

## 5. Roteiro de aceitação final

1. Confirmar ambiente publicado, API, banco e credenciais sandbox; registrar versão e data do teste.
2. Entrar em `/admin` com a conta do dono; confirmar que acesso sem autenticação é bloqueado.
3. Cadastrar produto com preço, variação e estoque conhecido; enviar foto pelo painel para o Supabase Storage via API Go e publicar o produto.
4. Abrir a loja em outra sessão; conferir foto, preço, variação e disponibilidade. Adicionar ao carrinho e recarregar para validar persistência local.
5. Preencher checkout convidado; conferir retirada/entrega, frete e total conforme decisões do dono. Criar o pedido e registrar seu identificador.
6. Pagar no Checkout Pro sandbox. Aguardar webhook; confirmar pagamento no backend, sem depender do retorno do navegador.
7. Abrir `/pedidos` com acesso protegido; conferir itens, total e status. Baixar PDF e conferir dados comerciais e indicação de recibo não fiscal somente após confirmação.
8. Localizar o mesmo pedido no painel; conferir cliente, pagamento e estoque. Alterar o status por uma transição permitida e verificar atualização no acompanhamento.
9. Reiniciar a API e confirmar permanência do produto, foto e pedido. Confirmar que compra e webhook repetidos não duplicam pedido, pagamento ou baixa de estoque.
10. Repetir os cenários recusado, pendente e cancelado; deixar pedido não pago vencer e comprovar devolução única do estoque. Testar aprovação tardia e sinalização para revisão.
11. Registrar evidências e resultado de cada cenário. Liberar operação financeira real somente após concluir o caminho crítico e configurar as credenciais de produção.

## 6. Riscos e dependências externas

- **Banco:** projeto Supabase/PostgreSQL, conexão TLS privada, permissões, migrations/RLS e testes reais ainda precisam de comprovação.
- **Storage/Auth:** bucket, regras e credenciais reais ainda pendentes; adaptador de upload testado com provedor HTTP simulado. Supabase Auth é arquitetura indicada, sem implementação/validação nesta etapa. Login JWT/bcrypt existente foi preservado.
- **Estoque:** executar migration 005 antes de subir a API atualizada. A API verifica sua presença na inicialização; expiração funciona com PostgreSQL e processo Go ativo. Pedidos em revisão exigem tratamento manual. Prazo inicial de 24 horas precisa de confirmação operacional do dono.
- **Pagamento:** depende da conta do vendedor, credenciais sandbox/produção, segredo e URL pública de webhook; nenhuma cobrança real foi comprovada.
- **Operação:** origem São Paulo/SP confirmada; depende das decisões do dono sobre endereço completo, retirada/entrega, frete, dados comerciais e trocas.
- **Hospedagem:** depende do provedor Go, variáveis privadas, domínio HTTPS, CORS e configuração Vercel. Publicações antigas em `TASKS.md` não comprovam o estado atual.
- **Aceite:** testes locais com mocks não comprovam banco, pagamento, Storage, instalação mobile ou compra em produção. Privacidade, retenção, backup e monitoramento seguem pendentes de validação.
- **Apresentação ao cliente:** distinguir demonstração local de loja liberada para vendas. As fontes registram pendências que impedem declarar operação independente em produção.

### Evidências locais — 21/10/2026

- `go test -race -count=1 ./...` com `TEST_DATABASE_URL` apontando para PostgreSQL 17 isolado: aprovado, incluindo migrations 001–005, estoque, pagamentos, RLS e Storage simulado.
- `go vet ./...`: aprovado.
- Web: `npm run typecheck` e `npm run build` aprovados após a integração de CEP. 21 cenários de navegador validados com APIs simuladas: 20 passaram na suíte completa e o cenário de CEP mobile passou em reexecução após correção de seletor do próprio teste.
- Recibos, HTTP e aplicação: `go test -race ./internal/receipts ./internal/interfaces/http ./internal/application` e `go vet` desses pacotes aprovados após o complemento de CEP/origem. PDF validado com endereços da loja e do cliente, cidade, UF e CEP.
- ViaCEP real: consulta única ao CEP público de exemplo 01001-000 retornou HTTP 200 e CORS permitido para GET. Indisponibilidade do serviço não bloqueia edição manual.
- CI limitado a Go/PostgreSQL e Next.js; Flutter retirado do workflow, sem alterações no app congelado.
- Nenhuma credencial real de Storage/pagamento ativada e nenhum deploy realizado nesta etapa.
