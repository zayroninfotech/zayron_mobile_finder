import { UserPortalShell } from '@/features/user-panel/components/UserPortalShell'

export default function UserLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return <UserPortalShell>{children}</UserPortalShell>
}
