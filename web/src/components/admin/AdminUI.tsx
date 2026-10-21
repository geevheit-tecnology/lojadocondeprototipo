import Link from "next/link";
import { ReactNode } from "react";
import { Icon } from "../ui/Icon";
export function AdminHeading({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="admin-heading">
      <div>
        <p className="admin-eyebrow">SUA LOJA, BEM CUIDADA</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}
export function AdminState({
  loading,
  error,
  reload,
}: {
  loading: boolean;
  error: string;
  reload: () => void;
}) {
  return (
    <>
      {loading && (
        <p className="admin-loading" role="status">
          <span />
          Carregando dados…
        </p>
      )}
      {error && (
        <div className="admin-alert" role="alert">
          <span>{error}</span>
          <button className="button" onClick={reload}>
            Tentar novamente
          </button>
        </div>
      )}
    </>
  );
}
export function EmptyState({
  title,
  text,
  href,
  label,
}: {
  title: string;
  text: string;
  href?: string;
  label?: string;
}) {
  return (
    <div className="admin-empty">
      <Icon name="box" width="36" height="36" />
      <h3>{title}</h3>
      <p>{text}</p>
      {href && (
        <Link className="button primary" href={href}>
          {label}
        </Link>
      )}
    </div>
  );
}
export function Metric({
  label,
  value,
  note,
  icon = "bag",
}: {
  label: string;
  value: ReactNode;
  note: string;
  icon?: "bag" | "box" | "tag" | "user";
}) {
  return (
    <article className="admin-metric">
      <span className="admin-metric-icon">
        <Icon name={icon} width="20" height="20" />
      </span>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </article>
  );
}
export function StatusBadge({ value }: { value: string }) {
  const labels: Record<string, string> = {
    PUBLISHED: "Publicado",
    DRAFT: "Rascunho",
    ARCHIVED: "Arquivado",
    PENDING_PAYMENT: "Aguardando pagamento",
    PAID: "Pago",
    PROCESSING: "Em preparação",
    SHIPPED: "Enviado",
    DELIVERED: "Concluído",
    CANCELLED: "Cancelado",
    REFUNDED: "Reembolsado",
  };
  return (
    <span className={`admin-status status-${value.toLowerCase()}`}>
      {labels[value] || value}
    </span>
  );
}
