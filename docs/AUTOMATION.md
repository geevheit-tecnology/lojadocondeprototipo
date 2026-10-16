# WhatsApp e IA — integração preparada, desativada

A pedido do dono, nenhuma credencial foi configurada e nenhuma mensagem real foi enviada. `WHATSAPP_ENABLED=false` e o interruptor persistido no banco começa em `false`. São necessárias as duas liberações para o worker responder.

## O que está implementado

- Webhook oficial: GET/POST `/api/v1/webhooks/whatsapp`.
- Verificação do challenge e assinatura HMAC SHA-256 da Meta.
- Fila PostgreSQL com deduplicação por ID, lease, tentativas e expiração antes da janela de atendimento terminar.
- Respostas somente a mensagens de texto recebidas no número configurado. Não há campanhas, disparos ou templates iniciados pela loja.
- Consulta ao catálogo real, respostas por Gemini e fallback de catálogo quando faltar chave, cota ou provedor.
- Limite diário global e persistente de chamadas à IA, incluindo tentativas que falharam. O dia é o dia do PostgreSQL (UTC no ambiente recomendado).
- Painel do dono: pausar atendimento, ajustar limite, acompanhar respostas/falhas e pedidos de atendimento humano.
- Nenhuma ferramenta de escrita financeira é exposta à IA. A resposta direciona a compra ao checkout; preço, estoque e pagamento são decididos pelo servidor/provedor.

A IA gera texto e pode errar. A automação não substitui separação física, entrega, devolução, disputas ou atendimento excepcional. Não confirma venda/pagamento por conversa.

## Caminho para ativar depois da validação

1. Validar a loja e aplicar migrations 001 a 004.
2. Criar/configurar o número comercial na WhatsApp Cloud API oficial da Meta.
3. Configurar somente no backend: `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_GRAPH_VERSION` e `STORE_URL` HTTPS.
4. Para IA, escolher em sua conta Google um modelo com cota gratuita e preencher `GEMINI_API_KEY` e `GEMINI_MODEL`. Sem chave, há resposta de catálogo sem IA.
5. Revisar a política de privacidade e as condições do nível gratuito antes de encaminhar mensagens de clientes a terceiros. O contexto enviado à IA é catálogo + mensagem recebida; não é enviada a base de pedidos/clientes.
6. Somente quando aprovado, definir `WHATSAPP_ENABLED=true`, configurar o webhook HTTPS na Meta e assinar os eventos de mensagens.
7. Entrar no painel do dono, começar com limite diário pequeno e habilitar respostas automáticas.
8. Homologar mensagem recebida, repetida, assinatura inválida, quota esgotada, falha do provedor, atendimento humano e pausa do dono.

Não coloque tokens em `NEXT_PUBLIC_*`, `--dart-define`, Git, prints ou frontend. Use o cofre de variáveis do provedor.

## Custos

- A Meta informa que mensagens de serviço dentro da janela de 24 horas após a mensagem do cliente não são cobradas. Outras categorias e situações podem ter cobrança.
- O Gemini oferece cotas gratuitas para modelos elegíveis, sujeitas à conta, região e limites. O sistema não contrata plano pago e não muda de provedor/plano automaticamente.
- O painel apresenta contadores de uso, não uma fatura monetária. A cobrança real deve ser conferida na Meta/Google e no provedor de hospedagem. Se a chave estiver vinculada a faturamento pago, as chamadas poderão ter custo.
- O limite é por quantidade de chamadas. Não há garantia de custo financeiro zero nem integração de faturamento dos provedores.

## Limites operacionais conhecidos

- Somente mensagens de texto; áudio, imagem e documentos ainda não são atendidos automaticamente.
- A resposta usa o catálogo da primeira página (até 24 produtos); não há memória completa de conversa nem rastreamento de pedidos pelo WhatsApp.
- O dono acompanha solicitações no painel; não há envio proativo ao WhatsApp pessoal do dono.
- A fila evita reprocessar o mesmo webhook. Uma queda entre o envio à Meta e a gravação da confirmação pode repetir uma resposta, pois o envio externo não participa da transação PostgreSQL.
- Após cinco tentativas ou expiração, o atendimento fica sinalizado para acompanhamento. Implantar rotina de retenção/exclusão de mensagens conforme a operação antes de grande volume.

Referências oficiais:
- https://business.whatsapp.com/products/platform-pricing
- https://developers.facebook.com/docs/whatsapp/cloud-api
- https://ai.google.dev/gemini-api/docs/pricing
- https://ai.google.dev/gemini-api/docs/rate-limits

## Botão visível de atendimento na loja

O botão flutuante “Precisa de ajuda?” abre um chat dentro da página. As respostas atuais são regras básicas (sem IA), com consulta de produtos/preços à API. O chat não envia mensagens ao WhatsApp, não cria pedidos e não confirma pagamentos.

O painel mostra explicitamente “WhatsApp ainda não ativado” e “IA ainda não ativada”. Para liberar futuramente apenas o link de contato humano, preencher `NEXT_PUBLIC_WHATSAPP_NUMBER` (país + DDD + número) e definir `NEXT_PUBLIC_WHATSAPP_ENABLED=true` antes do build web, após validação do dono. Esse link `wa.me` é separado da Cloud API/robô: ativá-lo não ativa a IA ou o worker. Ambos os valores seguem vazios/desativados nesta entrega.
