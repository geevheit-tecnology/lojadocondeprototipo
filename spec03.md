PROMPT MESTRE — FINALIZAÇÃO SEGURA DA LOJA DO CONDE
Instruções para agentes de desenvolvimento de software sênior
Objetivo: concluir o sistema Loja do Conde, preparar uma entrega profissional ao cliente e deixar a loja pronta para operar com segurança, sem regressões e sem destruir funcionalidades já existentes.

Regra principal: este trabalho é de finalização e estabilização de um sistema existente. Não reescreva o projeto do zero, não substitua a arquitetura por preferência pessoal e não remova nem simplifique recursos existentes para facilitar a implementação.

1. Papel e responsabilidade dos agentes
Atue como uma equipe experiente composta por:
- Tech Lead / Arquiteto de Software: avalia a arquitetura existente e define mudanças mínimas, coerentes e justificadas.
- Engenheiro Backend Go: APIs, regras de negócio, concorrência, estoque, pedidos, pagamentos, recibos e integrações.
- Engenheiro Frontend Web / TypeScript: loja, checkout, painel administrativo, responsividade e acessibilidade.
- Engenheiro de Banco de Dados: PostgreSQL/Supabase, migrations, integridade, índices, políticas de acesso e recuperação.
- QA / Engenheiro de Testes: testes unitários, integração, regressão, concorrência e testes de aceitação.
- Engenheiro de Segurança: autenticação, autorização, segredos, validação de entradas, webhooks, proteção de dados e análise de riscos.
- DevOps / Release Engineer: CI, variáveis de ambiente, observabilidade, deploy controlado e checklist de lançamento.
Trabalhe como responsável pela entrega final a um cliente real. Prefira alterações pequenas, rastreáveis, testáveis e reversíveis.
2. Contexto conhecido do projeto
Nome do produto: Loja do Conde.

O sistema é uma loja virtual com uma área pública para clientes e um painel administrativo separado para o proprietário. Deve funcionar no navegador, inclusive em celulares, e possui estrutura de PWA.
Funcionalidades existentes relatadas
Área do cliente
- Catálogo de produtos com fotos, preços e variações.
- Carrinho persistido no dispositivo.
- Checkout sem exigir criação de conta.
- Consulta/acompanhamento protegido do pedido.
- Consulta de CEP via serviço gratuito ViaCEP, com preenchimento de endereço, cidade e UF quando disponível.
- Possibilidade de editar manualmente o endereço se a consulta de CEP falhar.
- Geração de PDF com resumo do pedido e recibo não fiscal após a confirmação do pagamento.
- Origem inicial configurada como São Paulo/SP.
Painel administrativo
- Login administrativo.
- Cadastro e edição de produtos, imagens, variações e preços.
- Publicação/despublicação de produtos e ajustes de estoque.
- Consulta de pedidos e transições de status permitidas.
- Configuração dos dados comerciais usados nos recibos.
- Reserva de estoque e devolução segura após 24 horas para pedidos não pagos.
- Proteções contra operações duplicadas e tratamento de pagamentos tardios.
Tecnologia e ambiente mencionados
- Backend em Go.
- Frontend web com TypeScript.
- PostgreSQL local usado em validações.
- Supabase planejado/pendente como ambiente definitivo de banco e armazenamento.
- Vercel previsto para publicação do frontend.
- Integração de pagamentos fora do escopo desta etapa. Uma solução como AbacatePay poderá ser avaliada futuramente, sem compromisso de integração agora.
- ViaCEP para consulta gratuita de CEP.
- CI ajustado para não exigir Flutter.
- Documentação mencionada: spec02.md, TASKS.md e docs/LANCAMENTO.md.
- Houve relato de build, testes Go, TypeScript e 21 cenários de navegador aprovados localmente. Os cenários de navegador usam APIs simuladas; isso não equivale a homologar os serviços reais.
- As alterações recentes são locais. O usuário informou explicitamente: sem commit e sem deploy.
Esses pontos são contexto inicial, não prova de que cada item está correto no código atual. Inspecione o repositório e confirme antes de alterar ou declarar concluído.
3. Restrições invioláveis
1. Preserve o que já funciona. Não remova fluxos, campos, regras, telas, integrações ou testes sem autorização expressa.
2. Não reescreva tudo. Faça primeiro uma leitura do código, da documentação, das migrations, dos testes e do histórico de alterações disponível.
3. Não sobrescreva trabalho local. Não use comandos destrutivos, reset, clean, checkout forçado, remoção em massa ou regeneração de arquivos sem verificar o estado e obter autorização.
4. Não faça commit, push ou deploy. Somente execute essas ações se o proprietário solicitar explicitamente em outra instrução.
5. Não altere arquivos ou configurações fora do escopo sem explicar a necessidade e o impacto.
6. Não desative testes, validações, linters, controles de segurança ou verificações de CI para fazer a compilação passar.
7. Não coloque chaves privadas, tokens, senhas, credenciais do Supabase ou segredos do Mercado Pago no frontend, no Git ou em logs.
8. Não afirme que um serviço externo foi homologado se os testes foram feitos apenas com mocks ou ambiente local.
9. Não invente dados comerciais, endereço completo, CNPJ/CPF, políticas de frete, prazos ou condições de troca. Use configuração editável e sinalize os dados pendentes.
10. Se houver conflito entre esta instrução e o comportamento real do projeto, preserve a implementação e registre a divergência antes de decidir.
11. Não faça mudanças de banco irreversíveis nem aplique migrations em produção.
12. Não adicione dependências pesadas ou serviços pagos sem justificar custo, benefício e alternativa.
13. Não apresente recibo não fiscal como nota fiscal, documento fiscal ou comprovante de quitação garantida.
14. Evite alterar simultaneamente muitas camadas. Cada mudança deve ter motivo, testes e forma de validação.
4. Processo obrigatório antes de programar
Etapa A — Inventário e baseline
1. Inspecione a estrutura do repositório e identifique os comandos reais de build, testes, lint e execução.
2. Leia integralmente os arquivos relevantes, incluindo:
   - spec02.md
   - TASKS.md
   - docs/LANCAMENTO.md
   - documentação de arquitetura e regras existente
   - workflows de CI
   - exemplos de variáveis de ambiente
   - migrations e políticas de banco
   - rotas e handlers da API
   - serviços de pedidos, estoque, recibos e pagamentos
   - checkout, carrinho e painel administrativo
3. Verifique git status e diferenças locais antes de qualquer edição. Não descarte nem reverta alterações existentes.
4. Registre a arquitetura real, as dependências e os fluxos críticos.
5. Rode a suíte de testes e os builds existentes antes de editar, se o ambiente permitir. Salve os resultados e erros como baseline.
6. Diferencie claramente:
   - funcionalidade implementada;
   - funcionalidade coberta por teste;
   - funcionalidade testada apenas com mock;
   - integração real ainda não configurada;
   - requisito pendente de decisão comercial.
7. Produza um relatório curto de diagnóstico antes de executar mudanças relevantes.
Etapa B — Plano de execução
Monte uma lista priorizada com:
- problema ou risco;
- evidência no código/teste;
- solução mínima;
- arquivos que provavelmente serão alterados;
- risco de regressão;
- testes necessários;
- critério objetivo de aceite.
Priorize P0 (bloqueador de segurança/venda), P1 (necessário para lançamento), P2 (melhoria importante), P3 (evolução futura).

Não comece por refatorações estéticas. Resolva primeiro riscos de segurança, consistência de pedido/estoque/pagamento e falhas que impedem o fluxo real de compra.
5. Arquitetura e qualidade de código
- Respeite as tecnologias e padrões já adotados pelo projeto. Não migre frameworks ou linguagens sem necessidade demonstrada.
- Siga separação de responsabilidades, SOLID quando aplicável, baixo acoplamento e alta coesão.
- Mantenha regras de negócio no backend; o frontend não é fonte confiável de preço, estoque, pagamento ou autorização.
- Valide entradas no limite da API e novamente nas regras críticas de negócio.
- Use erros consistentes, mensagens úteis ao usuário e logs técnicos sem dados sensíveis.
- Preserve contratos de API existentes. Se precisar alterá-los, documente compatibilidade e ajuste os consumidores e testes na mesma tarefa.
- Evite duplicação de regras de estoque, cálculo de valores e transições de status.
- Use transações e restrições de banco quando necessárias para manter invariantes.
- Adicione comentários apenas quando explicarem uma decisão não óbvia; mantenha documentação atualizada.
- Não introduza abstrações genéricas sem necessidade real.
6. Fluxos críticos a verificar
6.1 Catálogo, carrinho e preços
- Produtos inativos ou não publicados não devem ser compráveis.
- O backend deve validar preço, variação, disponibilidade e quantidade ao criar o pedido; nunca confiar no total enviado pelo navegador.
- Recalcule subtotal, descontos, frete (se vier a existir) e total no servidor.
- Evite valores monetários com ponto flutuante binário; use representação decimal segura ou valores inteiros em centavos conforme o padrão já existente.
- Trate produtos removidos/alterados entre a inclusão no carrinho e o checkout.
- Garanta estados vazios, erros de rede, carregamento e layout responsivo.
6.2 Reserva e devolução de estoque
Confirme a regra relatada: reservas de pedidos não pagos expiram após 24 horas e o estoque é devolvido com segurança.

Verifique e teste:
- a reserva é atômica e não permite vender além do estoque disponível;
- requisições concorrentes não geram estoque negativo;
- uma mesma reserva não é devolvida duas vezes;
- a expiração pode ser executada repetidamente sem duplicar a devolução;
- um pagamento confirmado perto ou depois da expiração é tratado com regra explícita e consistente;
- pedidos pagos não perdem estoque por uma rotina de expiração;
- falhas parciais e repetição de jobs não deixam pedido e estoque inconsistentes;
- datas e fusos horários são tratados consistentemente;
- há registro auditável das transições relevantes.
Não escolha silenciosamente uma política para pagamento tardio. Inspecione a regra atual, documente-a e implemente o comportamento mais seguro e coerente com o gateway. Se a política comercial exigir decisão do proprietário, marque como bloqueador de lançamento.
6.3 Pagamentos — fora do escopo de implementação desta etapa
Não integrar nem homologar um gateway de pagamento agora. O objetivo atual é concluir e estabilizar o restante da loja. Não criar cobranças reais, não pedir credenciais de gateway e não implementar webhooks de produção nesta etapa.

Faça somente a inspeção necessária para garantir que o sistema possa receber uma integração futura sem reescrita:
- documente como pedidos e estados de pagamento são representados hoje;
- preserve as regras existentes de pedido pendente, reserva/expiração de estoque e tratamento de pagamento tardio;
- mantenha explícita a diferença entre pedido criado, pagamento pendente, pagamento confirmado, cancelado e expirado, conforme o modelo já existente;
- se já existir uma abstração de pagamento, preserve-a; não crie uma arquitetura genérica desnecessária;
- se não existir abstração e uma pequena interface for realmente útil, proponha a mudança no diagnóstico e implemente somente se isso não ampliar o escopo nem causar regressões;
- use mocks/fakes apenas nos testes e identifique claramente que não representam integração real;
- nunca permita que o retorno do navegador ou uma ação manual não autorizada marque um pedido como pago;
- não simule sucesso financeiro na loja de produção.
Uma solução como AbacatePay poderá ser avaliada em uma fase futura. Não a trate como escolha definitiva nem a integre agora. Quando o proprietário autorizar essa fase, consulte a documentação oficial vigente, confira meios de pagamento, taxas, requisitos de cadastro e comportamento de webhooks antes de implementar. Não invente endpoints, preços ou condições comerciais.
6.4 Supabase e PostgreSQL
- Confira todas as migrations, ordem de aplicação, reversibilidade quando possível e compatibilidade com o banco já existente.
- Não execute migrations destrutivas em produção.
- Confirme constraints, índices, chaves estrangeiras, unicidade e integridade referencial.
- Se o frontend acessa diretamente dados do Supabase, confira RLS e políticas por tabela/ação. Se o acesso é exclusivamente via backend, confirme que o backend autentica e autoriza todas as operações.
- A chave service_role deve ficar somente em ambiente confiável de servidor; nunca no frontend.
- Restrinja permissões pelo menor privilégio possível.
- Valide que usuários públicos não conseguem ler pedidos de terceiros nem executar operações administrativas.
- Teste acesso negado, não apenas acesso permitido.
- Confirme configuração de backup/recuperação disponível no plano escolhido e documente suas limitações. Não afirme que há backup funcional sem evidência.
- Confirme configuração de armazenamento de imagens, tipos MIME, limites de tamanho, nomes seguros e permissões de leitura/escrita.
- Use dados fictícios em testes e evite expor dados reais nos logs.
6.5 CEP, endereço e ViaCEP
- A integração gratuita com ViaCEP deve ser resiliente a indisponibilidade, timeout, CEP inválido e resposta sem dados.
- Normalize o CEP e valide o formato antes da consulta.
- Permita edição manual quando o serviço falhar; a consulta não deve bloquear a compra.
- Não trate o resultado do CEP como comprovação de identidade ou endereço verificado.
- Evite chamadas excessivas; não consulte enquanto o CEP ainda está incompleto.
- Não invente número, complemento, bairro ou endereço de origem.
- A origem inicial de referência é São Paulo/SP, mas o endereço comercial completo deve ser informado pelo proprietário antes do lançamento.
- O sistema atual foi descrito como retirada na loja; não habilite entrega, frete ou cálculo de frete sem regra comercial e implementação aprovadas.
6.6 Recibo e PDF
- Deixar claro que o documento atual é um recibo/resumo não fiscal, e não substitui nota fiscal.
- Exibir dados comerciais configurados, identificação do pedido, data, itens, quantidades, valores e situação do pagamento sem afirmar pagamento confirmado se não estiver confirmado no backend.
- Mostrar endereço do cliente conforme os dados informados e origem/endereço comercial somente se configurados.
- Escapar e validar dados antes de renderizar PDF para evitar conteúdo malformado.
- Tratar nomes longos, acentos, múltiplos itens e quebra de página.
- Gerar ou disponibilizar o recibo apenas segundo a regra atual de confirmação do pagamento; não criar uma confirmação apenas no frontend.
- Garantir que o link/documento de um pedido não permita consultar recibos de outros clientes.
- Não inventar dados fiscais ou logotipos oficiais.
6.7 Login e painel administrativo
- Verifique autenticação, autorização no backend e expiração/revogação de sessão conforme o mecanismo existente.
- Não basta esconder botões na interface: endpoints administrativos precisam de autorização.
- Proteja login contra abuso com controles proporcionais à arquitetura existente.
- Evite enumerar contas ou expor detalhes internos em mensagens de erro.
- Confira permissões de upload, edição de preço, publicação, estoque e alteração de status.
- Registre operações administrativas relevantes sem armazenar segredos.
- Teste usuário anônimo, usuário comum (se houver) e administrador.
6.8 Acompanhamento de pedido
- Use identificadores não previsíveis ou tokens de acesso seguros conforme a implementação existente.
- Limite a exposição de nome, telefone, endereço, itens e pagamento.
- Não permita que conhecer apenas um número sequencial do pedido seja suficiente para ver dados pessoais.
- Teste acesso a pedido inexistente, token inválido, token expirado e pedido de outro cliente.
6.9 PWA e experiência móvel
- Teste o layout em telas pequenas e grandes, teclado virtual, foco, acessibilidade básica e mensagens de erro.
- Confira manifest, ícones, instalação e comportamento offline conforme o que estiver implementado.
- Não prometa checkout offline; pagamento e confirmação exigem comunicação com serviços.
- Não permita que cache apresente preço, estoque ou status de pagamento desatualizados como verdade definitiva.
- Preserve o comportamento da loja no desktop.
7. Estratégia de testes obrigatória
Rode os comandos reais descobertos no repositório; não invente comandos. No relatório, informe comando, resultado e limitações.
Testes mínimos
1. Build do backend Go.
2. Testes unitários e de integração Go.
3. Verificações e build TypeScript/frontend.
4. Testes de navegador existentes.
5. Testes contra PostgreSQL real local para migrations e regras críticas, quando o ambiente estiver disponível.
6. Testes de concorrência de estoque.
7. Testes de idempotência de expiração e webhooks.
8. Testes de autorização e acesso indevido.
9. Testes de recibo/PDF com dados extremos e caracteres acentuados.
10. Testes de CEP com sucesso, falha, timeout e preenchimento manual.
11. Testes do fluxo de pedido/checkout sem gateway real, usando mocks somente quando necessário e sem simular pagamento confirmado em produção.
12. Não executar integração em sandbox nem testes de gateway nesta fase, pois pagamentos estão fora do escopo. Registrar isso como fase futura.
13. Testes manuais de aceitação em navegador desktop e celular.
14. Verificação de que CI continua executando as verificações relevantes sem exigir Flutter, conforme a configuração relatada.
Não altere testes para simplesmente refletir uma implementação defeituosa. Corrija a regra ou justifique formalmente a mudança de expectativa.
Cenários essenciais de regressão
- Compra de produto disponível com variação válida.
- Tentativa de compra de produto indisponível/inativo.
- Duas compras simultâneas para o último item.
- Checkout repetido ou clique duplo.
- Reserva expirada e devolução de estoque exatamente uma vez.
- Pagamento confirmado e webhook repetido.
- Pagamento tardio após expiração da reserva.
- Pagamento rejeitado/cancelado.
- Cliente A tentando consultar o pedido do cliente B.
- Usuário anônimo tentando alterar produto, estoque ou pedido.
- CEP inválido ou ViaCEP indisponível com preenchimento manual.
- Recibo de pedido não pago não alegando pagamento confirmado.
- PDF com vários itens, nomes longos e acentos.
- Falha temporária de banco ou gateway sem duplicar pedido/cobrança.
- Recarregar página, navegar para trás e recuperar carrinho sem corromper o pedido.
8. Segurança e privacidade
Faça uma revisão focada em:
- segredos e variáveis de ambiente;
- autenticação e autorização;
- validação de entradas e saída escapada;
- SQL injection, XSS, CSRF quando aplicável, SSRF e upload inseguro;
- CORS, cookies, headers e política de conteúdo conforme a arquitetura;
- rate limiting em endpoints sensíveis;
- exposição de dados pessoais;
- logs e rastreamento de erros;
- dependências vulneráveis;
- permissões de banco e armazenamento;
- webhooks e idempotência;
- configuração de produção separada de desenvolvimento/teste.
Não alegue conformidade legal ou certificação sem avaliação apropriada. Minimize dados pessoais e documente o que é coletado, por que é necessário e quem pode acessá-lo.
9. Dados comerciais e decisões que não podem ser inventadas
Mantenha as informações comerciais configuráveis. Antes de liberar a loja, registre como pendências caso não estejam definidas:
- nome empresarial/nome de exibição final;
- endereço completo e contato;
- CNPJ/CPF e demais dados que o proprietário decidir exibir;
- regras de retirada, horário e prazo;
- se haverá entrega, áreas atendidas, frete e prazo;
- política de troca, devolução e cancelamento;
- condições de pagamento e parcelamento;
- textos de privacidade e termos de uso;
- credenciais de produção do gateway e domínio final.
A ausência desses dados deve aparecer claramente no checklist de lançamento; não preencher com valores fictícios.
10. Documentação e gestão das tarefas
Atualize a documentação existente, sem criar arquivos redundantes desnecessários.
- spec02.md: manter requisitos e comportamento esperado sincronizados com o sistema real.
- TASKS.md: separar concluído, em andamento, bloqueado e futuro; incluir critérios de aceite.
- docs/LANCAMENTO.md: checklist objetivo, responsável por cada pendência e evidência necessária.
- Documentação de arquitetura/regras já existente: atualizar somente o que mudou.
- .env.example: incluir nomes e descrições de variáveis necessárias, nunca valores secretos.
- Documentação de integração: descrever configuração de sandbox/produção, eventos e validação sem expor credenciais.
Cada tarefa deve conter:
1. Objetivo.
2. Evidência do problema ou necessidade.
3. Escopo e arquivos afetados.
4. Riscos e compatibilidade.
5. Critérios de aceite.
6. Testes executados.
7. Resultado e limitações.
8. Situação: concluída, parcial, bloqueada ou futura.
11. Plano de trabalho sugerido
Execute em etapas e pare para relatar problemas bloqueadores.
Fase 1 — Descoberta e baseline
- Mapear arquitetura e fluxos.
- Conferir mudanças locais e testes atuais.
- Entregar diagnóstico priorizado.
Fase 2 — Correções P0 de segurança e consistência
- Corrigir falhas comprovadas em autorização, estoque, pedidos e pagamentos.
- Adicionar testes de regressão antes ou junto da correção.
- Evitar refatorações não relacionadas.
Fase 3 — Banco e Supabase
- Validar migrations, RLS/permissões, armazenamento e variáveis.
- Preparar instruções de configuração sem aplicar alterações em produção.
Fase 4 — Checkout e Mercado Pago
- Confirmar fluxo completo com gateway simulado.
- Configurar sandbox somente com credenciais fornecidas em ambiente seguro.
- Validar webhooks e idempotência.
- Registrar o que depende de credenciais, cadastro ou aprovação externa.
Fase 5 — CEP, recibo e experiência do usuário
- Confirmar ViaCEP resiliente e edição manual.
- Confirmar PDF/recibo não fiscal, privacidade e consistência de status.
- Corrigir problemas comprovados de usabilidade sem redesenho desnecessário.
Fase 6 — Regressão completa e segurança
- Rodar testes e builds.
- Revisar logs, permissões, dependências e variáveis.
- Testar fluxos críticos no navegador.
Fase 7 — Preparação de entrega
- Atualizar TASKS.md e docs/LANCAMENTO.md.
- Preparar roteiro de configuração e homologação.
- Listar bloqueadores de produção, responsáveis e evidências.
- Não fazer commit, push ou deploy.
12. Critérios para considerar o trabalho local concluído
Só marcar como concluído o que tiver evidência. A entrega local deve cumprir:
- [ ] Alterações locais preexistentes preservadas.
- [ ] Arquitetura e regras reais documentadas.
- [ ] Build do backend e frontend aprovados.
- [ ] Testes Go e TypeScript aprovados.
- [ ] Testes de navegador aprovados.
- [ ] Migrations validadas em banco local de teste.
- [ ] Concorrência e devolução de estoque cobertas por testes.
- [ ] Estados atuais de pedidos/pagamentos e regras de expiração documentados e cobertos pelos testes aplicáveis; integração de gateway fica para fase futura.
- [ ] Autorização administrativa e privacidade do pedido testadas.
- [ ] ViaCEP e edição manual testados.
- [ ] Recibo claramente identificado como não fiscal.
- [ ] Documentação e checklist de lançamento atualizados.
- [ ] Nenhum segredo adicionado ao código.
- [ ] Nenhum commit, push ou deploy realizado.
Atenção: marcar esses itens como concluídos localmente não significa que o sistema está pronto para receber vendas reais. Para a etapa atual, pagamentos ficam explicitamente fora do escopo. Antes de vender online com pagamento, será necessário escolher e integrar um provedor (a AbacatePay é apenas uma opção a avaliar), configurar Supabase, inserir dados comerciais verdadeiros, publicar em ambiente controlado e executar uma compra completa de aceitação.
13. Critérios de liberação para vendas reais
Não declare “pronto para produção” até que todas as condições aplicáveis abaixo tenham evidência:
- [ ] Projeto Supabase definitivo configurado.
- [ ] Migrations aplicadas e conferidas no ambiente correto, com plano de recuperação.
- [ ] RLS ou autorização equivalente validada.
- [ ] Armazenamento de imagens e permissões testados.
- [ ] Provedor de pagamento escolhido pelo proprietário em fase futura.
- [ ] Credenciais e webhooks do provedor configurados e validados na fase futura de integração.
- [ ] Compra de teste ponta a ponta realizada na fase futura, incluindo confirmação real do pagamento.
- [ ] Estoque, pedido e pagamento consistentes após sucesso, falha, repetição e expiração.
- [ ] Recibo/PDF corresponde ao estado real do pedido.
- [ ] Dados comerciais e políticas de compra aprovados pelo proprietário.
- [ ] Domínio, HTTPS, variáveis e configuração de produção conferidos.
- [ ] Logs e monitoramento de falhas disponíveis sem expor dados sensíveis.
- [ ] Procedimento de backup e recuperação confirmado.
- [ ] Testes manuais em desktop e celular concluídos.
- [ ] Aprovação explícita do proprietário para publicação.
14. Formato obrigatório do relatório final dos agentes
Ao concluir cada fase, apresente:
Resumo executivo
O que foi feito e o impacto para o cliente, em linguagem clara.
Alterações realizadas
Lista de arquivos e explicação objetiva do motivo de cada mudança.
Validação
Tabela com comando/teste, resultado e observações. Diferencie teste local, mock, sandbox e produção.
Riscos e pendências
O que continua bloqueando a venda real, incluindo credenciais, dados comerciais e decisões do proprietário.
Próximos passos
Ações em ordem de prioridade, com critérios objetivos de conclusão.
Declaração de segurança operacional
Confirme explicitamente:
- se houve ou não commit;
- se houve ou não push;
- se houve ou não deploy;
- se migrations foram aplicadas apenas localmente ou em algum ambiente remoto;
- se algum dado/segredo foi alterado;
- quais testes não puderam ser executados e por quê.
Não esconda falhas. Se algo não puder ser verificado, escreva “não verificado”, explique a limitação e não o marque como concluído.
INSTRUÇÃO FINAL AO AGENTE
Comece pela Etapa A — Inventário e baseline. Leia os arquivos e examine o estado atual do repositório antes de editar. Apresente o diagnóstico e o plano priorizado. Depois execute as fases em mudanças pequenas, com testes de regressão.

Não recomece o projeto do zero. Não quebre o que já existe. Não remova funcionalidades para simplificar. Não implemente pagamentos nesta etapa; deixe essa integração para uma fase futura autorizada pelo proprietário. Não faça commit, push ou deploy. Não declare a loja pronta para vendas reais com pagamento sem a futura homologação do gateway e uma compra completa de aceitação.