import type { User } from '@supabase/supabase-js';
import type { Profile } from '@/lib/types';
import {
  formatPublicDisplayName,
  maskEmailAddress,
  stripVietnameseAccents,
  validateContentSecurity,
  validateDisplayName as validateDisplayNameCore,
} from '@/lib/contentFilter';

export const ADMIN_EMAIL = 'truongduckyanh@gmail.com';

export function isAdminUser(
  profile: Profile | null | undefined,
  user: User | null | undefined
): boolean {
  if (profile?.role === 'admin') return true;
  const email = (user?.email ?? profile?.email ?? '').trim().toLowerCase();
  return email === ADMIN_EMAIL;
}

export function maskEmail(rawEmail: string | null | undefined): string {
  return maskEmailAddress(rawEmail);
}

export function sanitizePublicAuthorName(rawName: string | null | undefined): string {
  return formatPublicDisplayName(rawName);
}

export function getPublicDisplayName(
  profile: Profile | null | undefined,
  user: User | null | undefined
): string {
  return formatPublicDisplayName(profile?.full_name, user?.email ?? profile?.email);
}

export function stripVietnameseDiacritics(input: string): string {
  return stripVietnameseAccents(input).toLowerCase();
}

export interface DisplayNameValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

export function validateDisplayName(
  rawInput: string,
  options?: { isAdmin?: boolean }
): DisplayNameValidationResult {
  const result = validateDisplayNameCore(rawInput, options);
  return {
    valid: result.ok,
    normalized: result.normalized,
    error: result.reason ?? undefined,
  };
}

export interface ContentModerationResult {
  ok: boolean;
  reason?: string;
}

export function checkProhibitedContent(rawText: string): ContentModerationResult {
  const result = validateContentSecurity(rawText, { allowEmpty: true });
  return {
    ok: result.ok,
    reason: result.reason ?? undefined,
  };
}
