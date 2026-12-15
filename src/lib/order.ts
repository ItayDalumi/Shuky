import type { Listing, Order } from '@/data/types';
import { daysFromToday } from './format';

/** listing id → quantity */
export type Cart = Record<string, number>;

export const MAX_QUANTITY = 50;
/** How far ahead buyers can order */
export const ORDER_WINDOW_DAYS = 14;
/** "Ready now" items are picked up within this many days */
export const READY_PICKUP_DAYS = 2;
/** Pickup times offered on the store page */
export const PICKUP_FROM = '08:00';
export const PICKUP_TO = '21:00';

export function cartLines(cart: Cart, listings: Listing[]): { listing: Listing; quantity: number }[] {
  return listings.filter((l) => (cart[l.id] ?? 0) > 0).map((listing) => ({ listing, quantity: cart[listing.id] }));
}

export function cartCount(cart: Cart): number {
  return Object.values(cart).reduce((n, q) => n + q, 0);
}

export function cartTotal(cart: Cart, listings: Listing[]): number {
  return cartLines(cart, listings).reduce((n, { listing, quantity }) => n + listing.price * quantity, 0);
}

export type PickupDay = { date: string; enabled: boolean };

/**
 * Days the buyer can pick up the cart: pre-order items need their notice days, ready-now items
 * must be picked up within READY_PICKUP_DAYS. The same rules are enforced by place_order().
 */
export function pickupDays(cart: Cart, listings: Listing[], now: Date = new Date()): PickupDay[] {
  const lines = cartLines(cart, listings);
  const minNotice = Math.max(0, ...lines.map(({ listing }) => (listing.availability === 'preorder' ? (listing.noticeDays ?? 1) : 0)));
  const hasReady = lines.some(({ listing }) => listing.availability !== 'preorder');
  const last = hasReady ? READY_PICKUP_DAYS : ORDER_WINDOW_DAYS;
  return Array.from({ length: Math.min(ORDER_WINDOW_DAYS, Math.max(last, minNotice + 4)) + 1 }, (_, i) => ({
    date: daysFromToday(i, now),
    enabled: i >= minNotice && i <= last,
  }));
}

/** True when the cart mixes ready-now items with pre-orders that can't be picked up together. */
export function cartHasNoPickupDay(cart: Cart, listings: Listing[], now: Date = new Date()): boolean {
  return cartCount(cart) > 0 && !pickupDays(cart, listings, now).some((d) => d.enabled);
}

const toMinutes = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
const fromMinutes = (n: number) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;

/** Half-hour pickup slots. Today: only from an hour from now. */
export function pickupTimes(date: string, now: Date = new Date()): string[] {
  const isToday = date === daysFromToday(0, now);
  const earliest = isToday ? now.getHours() * 60 + now.getMinutes() + 60 : 0;
  const slots: string[] = [];
  for (let t = toMinutes(PICKUP_FROM); t <= toMinutes(PICKUP_TO); t += 30) {
    if (t >= earliest) slots.push(fromMinutes(t));
  }
  return slots;
}

/** The WhatsApp message a buyer can send the baker after ordering. */
export function orderWhatsAppText(opts: {
  bakerName: string;
  buyerName: string;
  lines: { title: string; quantity: number }[];
  pickupLabel: string;
  pickupTime: string;
  total: number;
}): string {
  const first = opts.bakerName.split(' ')[0];
  const items = opts.lines.map((l) => `${l.quantity} × ${l.title}`).join('\n');
  return `היי ${first}, הזמנתי דרך שוקי:\n${items}\nאיסוף: ${opts.pickupLabel} ב-${opts.pickupTime}\nסה״כ ₪${opts.total}\n${opts.buyerName}`;
}

// -----------------------------------------------------------------------------
// The baker's side
// -----------------------------------------------------------------------------

export type BakeLine = { key: string; title: string; unit: string | null; quantity: number };

/** "How much to bake" for a set of orders: quantities per item, cancelled orders left out. */
export function bakeTotals(orders: Order[]): BakeLine[] {
  const lines = new Map<string, BakeLine>();
  for (const o of orders) {
    if (o.status === 'cancelled') continue;
    for (const i of o.items) {
      const key = i.listingId ?? i.title;
      const line = lines.get(key) ?? { key, title: i.title, unit: i.unit, quantity: 0 };
      line.quantity += i.quantity;
      lines.set(key, line);
    }
  }
  return [...lines.values()].sort((a, b) => b.quantity - a.quantity);
}

export type DaySummary = { orders: number; total: number; paid: number; unpaid: number };

export function daySummary(orders: Order[]): DaySummary {
  const live = orders.filter((o) => o.status !== 'cancelled');
  const total = live.reduce((n, o) => n + o.total, 0);
  const paid = live.filter((o) => o.paid).reduce((n, o) => n + o.total, 0);
  return { orders: live.length, total, paid, unpaid: total - paid };
}

/** Days that have orders, in order, plus today (so the tab always opens somewhere sensible). */
export function orderDays(orders: Order[], today: string): string[] {
  return [...new Set([today, ...orders.map((o) => o.pickupDate)])].sort();
}

/** Which day the orders tab opens on: today if it has orders, else the next day that does. */
export function defaultOrderDay(orders: Order[], today: string): string {
  const upcoming = orders
    .filter((o) => o.status !== 'cancelled' && o.pickupDate >= today)
    .map((o) => o.pickupDate)
    .sort();
  return upcoming[0] ?? today;
}

export function ordersOn(orders: Order[], date: string): Order[] {
  return orders
    .filter((o) => o.pickupDate === date)
    .sort((a, b) => (a.status === 'cancelled' ? 1 : 0) - (b.status === 'cancelled' ? 1 : 0) || a.pickupTime.localeCompare(b.pickupTime));
}
