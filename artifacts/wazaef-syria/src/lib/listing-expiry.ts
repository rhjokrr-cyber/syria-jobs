const DAY_MS = 24 * 60 * 60 * 1000;

export function daysUntilExpiry(expiresAt: string, now = Date.now()): number | null {
  const timestamp = new Date(expiresAt).getTime();
  if (!Number.isFinite(timestamp)) return null;
  return Math.ceil((timestamp - now) / DAY_MS);
}

export function expiryLabel(expiresAt: string): string {
  const days = daysUntilExpiry(expiresAt);
  if (days === null) return "تاريخ الانتهاء غير متاح";
  if (days <= 0) return "انتهى الإعلان";
  return `ينتهي بعد ${new Intl.NumberFormat("ar-SY").format(days)} يوم`;
}
