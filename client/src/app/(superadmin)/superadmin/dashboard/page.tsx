import type { Metadata } from"next";
import { SuperAdminDashboardView } from"@/features/superadmin-panel/components";

export const metadata: Metadata = {
  title:"Zayro Finder - SuperAdmin Global Command",
};

export default function SuperAdminDashboardPage() {
  return <SuperAdminDashboardView />;
}