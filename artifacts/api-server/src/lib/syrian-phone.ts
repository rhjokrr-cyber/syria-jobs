const DIGIT_TRANSLATION: Record<string, string> = {
  "٠": "0",
  "١": "1",
  "٢": "2",
  "٣": "3",
  "٤": "4",
  "٥": "5",
  "٦": "6",
  "٧": "7",
  "٨": "8",
  "٩": "9",
  "۰": "0",
  "۱": "1",
  "۲": "2",
  "۳": "3",
  "۴": "4",
  "۵": "5",
  "۶": "6",
  "۷": "7",
  "۸": "8",
  "۹": "9",
};

export function normalizeSyrianMobileNumber(value: string): string | null {
  const normalizedDigits = value.replace(/[٠-٩۰-۹]/g, (digit) => DIGIT_TRANSLATION[digit]);
  const compact = normalizedDigits.replace(/[\s()-]/g, "");
  if (/^09\d{8}$/.test(compact)) {
    return `963${compact.slice(1)}`;
  }

  const international = compact.startsWith("+") ? compact.slice(1) : compact;
  return /^9639\d{8}$/.test(international) ? international : null;
}

export const LISTING_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

export function getListingExpiryDate(now = new Date()): Date {
  return new Date(now.getTime() + LISTING_LIFETIME_MS);
}
