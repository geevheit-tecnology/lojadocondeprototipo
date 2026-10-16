# Loja do Conde

Loja Next.js/PWA e cliente Flutter usando API Go. O código de integração está preparado; banco real, pagamento, publicação e WhatsApp/IA precisam de homologação antes da operação pública.

- Situação atual e checklist: [TASKS.md](TASKS.md)
- Validação local: [docs/LOCAL_READY.md](docs/LOCAL_READY.md)
- Banco, deploy e pagamento: [docs/DEPLOY.md](docs/DEPLOY.md)
- Recibos PDF e exports internos: [docs/RECEIPTS.md](docs/RECEIPTS.md)
- WhatsApp e IA desativados: [docs/AUTOMATION.md](docs/AUTOMATION.md)

Não há senha padrão do dono. Configure `ADMIN_EMAIL` e `ADMIN_PASSWORD_HASH` no backend. O padrão de pagamento é desativado e o padrão de entrega é retirada na loja. O carrinho fica no dispositivo; pedidos e estoque dependem de PostgreSQL para persistência compartilhada.

