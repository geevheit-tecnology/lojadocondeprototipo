# Revisão do spec1 — 20/10/2026

A referência é a [página de loja virtual da Nuvemshop](https://www.nuvemshop.com.br/site/loja-virtual). A aplicação continua sendo a Loja do Conde: a melhoria aproveita a ideia de cadastro simples de conteúdo com prévia, sem substituir a identidade visual ou transformar a loja em uma plataforma para múltiplos lojistas.

## Entrega desta etapa

- Admin: escolha de foto do computador, envio autenticado, prévia, substituição e remoção; a URL HTTPS continua disponível.
- Descrição com parágrafos, contador e prévia em texto, sem executar HTML fornecido pelo usuário.
- Vitrine: descrição completa expansível, além do resumo atual.
- Ao editar, categoria, slug, promoção e imagens não alteradas são preservados. As variações adicionais continuam sendo enviadas com o estoque esperado.
- Fotos são validadas pelo conteúdo, com limite de 5 MB e 16 megapixels. Somente JPG/PNG são aceitos e recodificados para JPEG; nomes originais e metadados não são reutilizados.
- Arquivos ficam fora do banco, com nomes aleatórios. O banco guarda a URL relativa; os clientes web e Flutter resolvem o endereço pela base da API.

## Como habilitar as fotos

Defina `MEDIA_DIR` no processo da API, por exemplo `MEDIA_DIR=./uploads go run ./cmd/api` em `backend/`. Sem essa variável, upload retorna uma mensagem de armazenamento não configurado; fotos por URL continuam funcionando.

Em produção, monte um volume persistente, acessível ao usuário do processo, e aponte `MEDIA_DIR` para ele. O diretório deve ser exclusivo para essas imagens. A API publica os arquivos em `/api/v1/media/{nome}`. Faça backup do volume junto do banco. Um filesystem efêmero perde arquivos no próximo deploy; não o utilize para fotos reais.

Esta etapa oferece uma foto principal no editor, preservando a coleção existente quando ela não é alterada. Galeria com múltiplos uploads, ordenação, thumbnails e limpeza automática de arquivos sem produto continuam pendentes. Fotos enviadas antes de cancelar a edição permanecem no volume; acompanhe seu uso e não apague arquivos referenciados por produtos.

## O que falta para operação em produção

A inspeção confirmou código para catálogo, carrinho, checkout, login do dono, produtos, pedidos, recibos e preparação de pagamentos. A presença do código não comprova funcionamento externo.

- Validar as migrations e os fluxos de reserva/devolução de estoque em PostgreSQL real, com `TEST_DATABASE_URL` em ambiente isolado.
- Configurar API, banco, volume de fotos, HTTPS, CORS, credenciais administrativas e backups no ambiente publicado.
- Validar, na URL publicada, login, cadastro com foto, edição, estoque, compra e acompanhamento após reiniciar a API.
- Homologar o gateway de pagamentos antes de ativar cobrança real; confirmar webhooks e idempotência.
- Validar instalação PWA em telefone e recuperação após perda de conexão.
- WhatsApp, Gemini e envio externo de recibos permanecem sujeitos à validação e ativação posteriores do dono.

Não foi feito deploy nem ativação de serviços externos nesta etapa. `docs/LOCAL_READY.md`, `docs/DEPLOY.md` e `docs/EXTERNAL_MANUAL.md` detalham a base anterior. O checklist histórico `TASKS.md` contém itens antigos que não representam sozinho o estado atual.

## Validação desta entrega

- Build de produção Next.js, incluindo TypeScript: passou.
- Nove testes Chrome com API simulada: passaram, incluindo edição com preservação de dados, transporte de upload e layout de 390 px sem rolagem horizontal.
- `go test ./...`: passou. Os testes novos validam autorização, rejeição de SVG/arquivo excessivo, recodificação, leitura do arquivo em uma nova instância do handler e URLs permitidas. Isso não substitui integração com PostgreSQL real.
- `flutter analyze`: sem problemas. Os quatro testes Flutter existentes passaram.
- Não houve validação em ambiente publicado ou com gateway real.

## Ajustes incrementais — 21/10/2026

Por orientação do dono, o visual existente da vitrine, seus banners, cores, navegação e o painel foram preservados. A referência de marketplace foi aplicada ao fluxo de compra:

- Foto e nome do card abrem `/produto/{slug}`, mantendo a variação escolhida.
- Página de produto com fotos já cadastradas, ampliação, descrição, variação, preço, quantidade, adicionar ao carrinho e comprar agora.
- Variações esgotadas não podem ser compradas na nova página; a quantidade disponível considera o que já está no carrinho. A API continua responsável pela validação final de preço e estoque.
- O carrinho mostra foto, variação/modelo, preço unitário e subtotal por item. O fluxo de registro de pedido e recibos foi mantido.
- Build Next.js com TypeScript e onze testes de navegador com API simulada passaram, incluindo seleção de variação, fotos, quantidade, subtotal, checkout, erro de produto e estoque esgotado.

Não foram adicionados catálogo fictício, avaliações, vendas, cupons ou promessas de frete para preencher a interface.
- Conferência adicional no Chrome com a API Go local em memória: abertura do produto, foto carregada, compra para o carrinho e layout móvel de 390 px sem rolagem horizontal. Nenhum pedido foi registrado nessa conferência manual.
