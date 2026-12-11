import type { Metadata } from"next";
import React from"react";
import"@/features/superadmin-panel/theme/superadmin-theme.css";
import { SuperAdminPortalShell } from"@/features/superadmin-panel/components";

export const metadata: Metadata = {
  title:"Zayro Finder - SuperAdmin Global Command",
};

export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <SuperAdminPortalShell>{children}</SuperAdminPortalShell>;
}