# Recibos e documentos da compra

Frete foi retirado desta etapa por pedido do dono. A loja continua com retirada local.

## Cliente final

No checkout após registrar o pedido e em **Meus pedidos**:

- Ver ou baixar PDF com a logo da loja no topo.
- Documento com dados da loja, cliente, pedido, data, produtos/SKUs, quantidades, preços unitários, subtotal, desconto e total.
- Preparar o PDF para compartilhar. Em dispositivos compatíveis, o sistema de compartilhamento permite escolher WhatsApp/e-mail. Nos demais, baixar o PDF e anexar manualmente.
- Enviar ao e-mail cadastrado na compra quando o provedor estiver ativado.

O cliente não recebe botões de exportação JSON/TXT. O backend também bloqueia esses formatos para tokens de cliente.

**Pedido pendente gera “Resumo do pedido”, sem confirmar pagamento.** Somente estados pagos/confirmados e sem revisão financeira geram “Recibo de pagamento”. Cancelamento, reembolso ou revisão nunca são apresentados como quitação. Não há emissão de NF-e/NFC-e oficial: o PDF é um documento não fiscal.

## Área do dono

Em cada pedido, abrir **Recibo e arquivos deste pedido**:

- PDF para cliente.
- JSON e TXT para uso interno/integração, com versão do esquema, valores em centavos e sem tokens/chaves de idempotência.
- Envio direto de PDF por e-mail ou WhatsApp quando os respectivos provedores forem ativados.

Em **Dados da loja nos recibos**, editar nome, documento, endereço e contatos comerciais. A logo atual é a fornecida em `imagem/logo.jpeg`, embutida no backend para os PDFs não dependerem de URL externa. Ainda não há upload/troca de logo pelo painel.

Dados comerciais usam `store_settings` no PostgreSQL. Na prévia sem banco, alterações são somente em memória. Também podem ser definidos inicialmente pelas variáveis `RECEIPT_STORE_*`.

## Endpoints e proteção

- `GET /api/v1/orders/{id}/receipt`: PDF para token do próprio pedido ou admin.
- `POST /api/v1/orders/{id}/receipt/email`: envia apenas para o e-mail já registrado naquele pedido.
- `GET /api/v1/admin/orders/{id}/export?format=pdf|json|txt`: exclusivo do lojista.
- `POST /api/v1/admin/orders/{id}/receipt/whatsapp`: exclusivo do lojista; usa telefone cadastrado no pedido.
- `GET/PUT /api/v1/admin/receipt-settings`: dados comerciais do documento.
- `GET /api/v1/receipts/capabilities`: informa somente a disponibilidade dos envios, sem credenciais.

Os arquivos são gerados dos dados do servidor, e não de valores enviados pelo navegador. Downloads usam Authorization, sem token em URL, e `Cache-Control: no-store, private`.

## Ativação futura do e-mail

Mantido desligado por padrão: `RECEIPT_EMAIL_ENABLED=false`.

Após validação do dono:
1. Aplicar a migration 004 no PostgreSQL.
2. Configurar Resend e validar o domínio remetente.
3. Configurar `RESEND_API_KEY`, `RECEIPT_EMAIL_FROM` e então `RECEIPT_EMAIL_ENABLED=true`.
4. Homologar recebimento do PDF, endereço inválido, falha de provedor e repetição da solicitação.

O provedor recebe **somente PDF como anexo**, com assunto/corpo correspondentes ao estado real do pedido. A resposta da API significa aceitação pelo provedor, não comprova entrega na caixa de entrada. Não foi configurada nenhuma credencial real nem enviado e-mail nesta implementação.

## Ativação futura do WhatsApp

Mantido desligado por padrão: `RECEIPT_WHATSAPP_ENABLED=false`. O robô/Cloud API também continua desligado.

O envio direto exige PostgreSQL, credenciais Meta, `WHATSAPP_ENABLED=true` e `RECEIPT_WHATSAPP_ENABLED=true`. O PDF é enviado como documento após upload autenticado. O cliente precisa ter iniciado conversa dentro da janela de atendimento: sem registro de mensagem recente na fila, o envio direto é bloqueado e o painel orienta compartilhar manualmente. Não foram implementados templates para iniciar conversas fora dessa janela.

O compartilhamento manual de arquivo pelo dispositivo é separado do envio direto pela Cloud API. O sistema não envia mensagem real sem ativação e ação do usuário.

## Repetição e falhas

A migration 004 registra tentativas de envio por pedido, canal e conteúdo. Um documento já aceito não é enviado novamente por um clique repetido. Uma tentativa de resultado incerto exige conferência no provedor antes de repetir; o sistema não dispara novamente às cegas. A tabela armazena referência do provedor, sem corpo de mensagem ou credencial.

## Validações

- Testes de PDF, logo embutida, acentos e múltiplas páginas.
- Testes de estados de pagamento, valores e ausência de segredos nos exports.
- Testes de autorização: cliente não exporta JSON/TXT nem acessa outro pedido.
- Teste do anexo de e-mail com transporte HTTP simulado; nenhum envio real.
- Testes Chrome de download PDF do cliente, preparo para compartilhar e exportação JSON/TXT do dono.

PostgreSQL, Resend e WhatsApp reais continuam dependendo de homologação externa. Os testes PostgreSQL são pulados sem `TEST_DATABASE_URL`.

Referências oficiais: https://resend.com/docs/dashboard/emails/attachments e https://developers.facebook.com/docs/whatsapp/cloud-api/reference/media
