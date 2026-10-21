"use client";
import { useAdminQuery } from "./AdminProvider";
import { AdminState } from "./AdminUI";
type System = {
  database: boolean;
  media: boolean;
  payments: boolean;
  environment: string;
};
export function AdminEnvironmentBanner() {
  const { data } = useAdminQuery<System>("/admin/system");
  return data?.database === false ? (
    <p className="admin-environment-note">
      Ambiente de demonstração: produtos, pedidos e ajustes ficam em memória e
      são reiniciados ao parar a API. As fotos exigem armazenamento persistente
      para uso em produção.
    </p>
  ) : null;
}
export function SystemStatus() {
  const r = useAdminQuery<System>("/admin/system");
  return (
    <section className="admin-panel">
      <h2>Operação da loja</h2>
      <AdminState loading={r.loading} error={r.error} reload={r.reload} />
      {r.data && typeof r.data.database === "boolean" && (
        <dl className="admin-detail-list">
          <div>
            <dt>Dados da loja</dt>
            <dd>
              {r.data.database
                ? "Banco de dados configurado"
                : "Demonstração em memória"}
            </dd>
          </div>
          <div>
            <dt>Envio de fotos</dt>
            <dd>
              {r.data.media
                ? "Armazenamento configurado"
                : "Aguardando configuração"}
            </dd>
          </div>
          <div>
            <dt>Pagamento online</dt>
            <dd>{r.data.payments ? "Provedor configurado" : "Desativado"}</dd>
          </div>
          <div>
            <dt>Ambiente</dt>
            <dd>
              {r.data.environment === "production"
                ? "Produção"
                : r.data.environment === "staging"
                  ? "Homologação"
                  : "Desenvolvimento"}
            </dd>
          </div>
        </dl>
      )}
      <p>
        Os indicadores mostram a configuração atual. A validação de pagamentos,
        persistência e backups deve ser concluída antes de operar em produção.
      </p>
    </section>
  );
}
