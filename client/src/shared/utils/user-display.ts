import type { NotifyOptions } from '@/shared/components/ToastProvider';
import type { User } from '@/shared/types/auth.types';

export function extractFirstName(account: Pick<User, 'full_name' | 'username'>): string {
  const trimmedFullName = account.full_name?.trim();
  if (trimmedFullName) {
    return trimmedFullName.split(/\s+/)[0];
  }
  return account.username.trim();
}

export function authSuccessMessage(
  account: Pick<User, 'full_name' | 'username' | 'role'>,
): string {
  const firstName = extractFirstName(account);
  if (account.role === 'SUPERADMIN') {
    return `Signed in as Superadmin, ${firstName}`;
  }
  return `Welcome ${firstName}`;
}

export function authToastOptions(account: Pick<User, 'role'>): NotifyOptions {
  return { tone: account.role === 'SUPERADMIN' ? 'superadmin' : 'user' };
}
