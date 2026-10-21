import { ReactNode } from "react";
import { AdminProvider } from "../../components/admin/AdminProvider";
import { AdminShell } from "../../components/admin/AdminShell";
import "./admin.css";
export const metadata = {
  title: "Gestão | Loja do Conde",
  robots: { index: false, follow: false },
};
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AdminProvider>
      <AdminShell>{children}</AdminShell>
    </AdminProvider>
  );
}
