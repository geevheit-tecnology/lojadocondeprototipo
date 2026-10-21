"use client";
import { useAdmin } from "../../../components/admin/AdminProvider";
import { AdminHeading } from "../../../components/admin/AdminUI";
import { SystemStatus } from "../../../components/admin/SystemStatus";
import { ReceiptBusinessSettings } from "../../../components/receipts/ReceiptBusinessSettings";
export default function SettingsPage() {
  const { token } = useAdmin();
  return (
    <>
      <AdminHeading
        title="Configurações"
        description="Os dados comerciais que acompanham os documentos da sua loja."
      />
      <ReceiptBusinessSettings token={token} />
      <SystemStatus />
    </>
  );
}
