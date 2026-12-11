import type { Metadata } from"next";
import { SuperAdminAuditLogView } from"@/features/superadmin-panel/components";

export const metadata: Metadata = {
  title:"Zayro Finder - Audit Log",
};

export default function SuperAdminAuditLogPage() {
  return <SuperAdminAuditLogView />;
}