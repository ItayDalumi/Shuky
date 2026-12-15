import { initialListings } from '@/data/mock';
import type { Listing } from '@/data/types';
import { cartCount, cartHasNoPickupDay, cartTotal, orderWhatsAppText, pickupDays, pickupTimes } from '../order';

const now = new Date(2026, 11, 15, 14, 10); // Tue 15/12/2026 14:10
const ready: Listing = { ...initialListings[0], id: 'r', price: 25, availability: 'ready', noticeDays: undefined };
const cake: Listing = { ...initialListings[0], id: 'c', price: 180, availability: 'preorder', noticeDays: 2 };
const week: Listing = { ...initialListings[0], id: 'w', price: 90, availability: 'preorder', noticeDays: 7 };
const all = [ready, cake, week];

describe('cart', () => {
  it('counts and totals', () => {
    expect(cartCount({ r: 2, c: 1 })).toBe(3);
    expect(cartTotal({ r: 2, c: 1 }, all)).toBe(230);
    expect(cartTotal({}, all)).toBe(0);
  });
});

describe('pickupDays', () => {
  const enabled = (cart: Record<string, number>) => pickupDays(cart, all, now).filter((d) => d.enabled).map((d) => d.date);
  it('ready-now items: today to 2 days from now', () => {
    expect(enabled({ r: 1 })).toEqual(['2026-12-15', '2026-12-16', '2026-12-17']);
  });
  it('pre-orders wait for their notice days', () => {
    const days = enabled({ c: 1 });
    expect(days[0]).toBe('2026-12-17');
    expect(days.at(-1)).toBe('2026-12-29'); // 14 days ahead
  });
  it('the longest notice in the cart wins', () => {
    expect(enabled({ c: 1, w: 1 })[0]).toBe('2026-12-22');
  });
  it('flags a cart that has no common pickup day', () => {
    expect(cartHasNoPickupDay({ r: 1, w: 1 }, all, now)).toBe(true);
    expect(cartHasNoPickupDay({ r: 1, c: 1 }, all, now)).toBe(false); // day +2 works for both
  });
});

describe('pickupTimes', () => {
  it('half-hour slots from 08:00 to 21:00', () => {
    const t = pickupTimes('2026-12-16', now);
    expect(t[0]).toBe('08:00');
    expect(t.at(-1)).toBe('21:00');
    expect(t).toHaveLength(27);
  });
  it('today starts an hour from now', () => {
    expect(pickupTimes('2026-12-15', now)[0]).toBe('15:30');
  });
});

it('WhatsApp follow-up text', () => {
  expect(
    orderWhatsAppText({
      bakerName: 'מיכל אברהם',
      buyerName: 'נועה',
      lines: [{ title: 'עוגיות', quantity: 2 }],
      pickupLabel: 'מחר · 16/12',
      pickupTime: '17:30',
      total: 50,
    }),
  ).toBe('היי מיכל, הזמנתי דרך שוקי:\n2 × עוגיות\nאיסוף: מחר · 16/12 ב-17:30\nסה״כ ₪50\nנועה');
});

describe('the baker side', () => {
  const { bakeTotals, daySummary, defaultOrderDay, ordersOn } = jest.requireActual('../order') as typeof import('../order');
  const base = { buyerPhone: '050-000-0000', note: null, createdAt: '', status: 'new' as const };
  const orders = [
    { ...base, id: 'a', buyerName: 'א', pickupDate: '2026-12-16', pickupTime: '18:00', total: 90, paid: true,
      items: [{ listingId: 'cake', title: 'עוגה', unit: null, unitPrice: 45, quantity: 2 }] },
    { ...base, id: 'b', buyerName: 'ב', pickupDate: '2026-12-16', pickupTime: '09:00', total: 70, paid: false,
      items: [{ listingId: 'cake', title: 'עוגה', unit: null, unitPrice: 45, quantity: 1 },
              { listingId: 'cookies', title: 'עוגיות', unit: 'קופסה', unitPrice: 25, quantity: 1 }] },
    { ...base, id: 'c', buyerName: 'ג', pickupDate: '2026-12-16', pickupTime: '08:00', total: 45, paid: false, status: 'cancelled' as const,
      items: [{ listingId: 'cake', title: 'עוגה', unit: null, unitPrice: 45, quantity: 1 }] },
    { ...base, id: 'd', buyerName: 'ד', pickupDate: '2026-12-18', pickupTime: '10:00', total: 25, paid: false,
      items: [{ listingId: 'cookies', title: 'עוגיות', unit: 'קופסה', unitPrice: 25, quantity: 1 }] },
  ];

  it('how much to bake: per item, cancelled orders left out', () => {
    const day = orders.filter((o) => o.pickupDate === '2026-12-16');
    expect(bakeTotals(day).map((l) => [l.title, l.quantity])).toEqual([['עוגה', 3], ['עוגיות', 1]]);
  });
  it('day summary: orders, total, paid and unpaid', () => {
    expect(daySummary(orders.filter((o) => o.pickupDate === '2026-12-16'))).toEqual({ orders: 2, total: 160, paid: 90, unpaid: 70 });
  });
  it('opens on the next day with orders', () => {
    expect(defaultOrderDay(orders, '2026-12-15')).toBe('2026-12-16');
    expect(defaultOrderDay(orders, '2026-12-17')).toBe('2026-12-18');
    expect(defaultOrderDay(orders, '2026-12-20')).toBe('2026-12-20');
  });
  it('a day\'s orders by pickup time, cancelled last', () => {
    expect(ordersOn(orders, '2026-12-16').map((o) => o.id)).toEqual(['b', 'a', 'c']);
  });
});
