import { Platform } from 'react-native';

/** Where the public store pages are hosted. Override with EXPO_PUBLIC_STORE_BASE_URL (no trailing slash). */
export function storeBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_STORE_BASE_URL;
  if (fromEnv) return fromEnv.replace(/\/+$/, '');
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.origin;
  return 'https://shuky.pages.dev';
}

export function storeUrl(slug: string): string {
  return `${storeBaseUrl()}/${slug}`;
}

/** Shown under the URL field: "shuky.pages.dev/" */
export function storeUrlPrefix(): string {
  return `${storeBaseUrl().replace(/^https?:\/\//, '')}/`;
}

/** The message bakers post in the neighborhood WhatsApp group. */
export function storeShareText(name: string, slug: string): string {
  const first = name.split(' ')[0];
  return `מה יוצא השבוע מהתנור של ${first}? אפשר להזמין כאן, בלי הרשמה ובלי אפליקציה:\n${storeUrl(slug)}`;
}

/** Store links: latin letters, digits and dashes, 3-30 characters. */
export function isValidSlug(raw: string): boolean {
  return /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(raw.trim().toLowerCase());
}
