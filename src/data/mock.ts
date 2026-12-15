/**
 * Static mock data for Phase 1 (no backend yet).
 * Phase 2 replaces this with Supabase tables: profiles, listings, trades, ratings.
 */
import type { AdminReport, AppNotification, CurrentUser, Listing, MyStore, Order, Seller, Trade } from './types';

/** ISO date `days` days before now, so "נאפה היום" stays true whenever the app runs. */
function daysBefore(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

export const COMMUNITY = 'להבים';

export const currentUser: CurrentUser = {
  id: 'me',
  name: 'איתי',
  community: COMMUNITY,
  email: 'itai@example.com',
  phone: '050-123-4567',
  xp: 340,
  trades: 12,
  rating: 4.9,
};

/** Fake numbers, for wa.me links only */
export const sellers: Seller[] = [
  { id: 's1', name: 'דנה כהן', distanceMeters: 350, level: 4, trades: 23, rating: 4.9, whatsapp: '050-000-0001' },
  { id: 's2', name: 'יוסי לוי', distanceMeters: 620, level: 2, trades: 6, rating: 4.7, whatsapp: '050-000-0002' },
  { id: 's3', name: 'מיכל אברהם', distanceMeters: 1240, level: 3, trades: 14, rating: 5.0, whatsapp: '050-000-0003' },
  { id: 's4', name: 'רונית שגיא', distanceMeters: 480, level: 5, trades: 41, rating: 4.8, whatsapp: '050-000-0004' },
  { id: 's5', name: 'עמית ברק', distanceMeters: 230, level: 1, trades: 2, rating: 4.5, whatsapp: '050-000-0005' },
  {
    id: 'me',
    name: currentUser.name,
    distanceMeters: 0,
    level: 3,
    trades: currentUser.trades,
    rating: currentUser.rating,
    whatsapp: currentUser.phone,
  },
];

export const initialListings: Listing[] = [
  {
    id: 'l1',
    title: 'עוגיות שוקולד ביתיות',
    category: 'cookies',
    price: 25,
    unit: 'קופסה של 12',
    description: 'עוגיות שוקולד צ׳יפס שאני אופה כל יום חמישי. רכות מבפנים ופריכות בקצוות.',
    availability: 'ready',
    bakedAt: daysBefore(0),
    dietary: ['kosher', 'nutFree'],
    sellerId: 's1',
    createdAt: daysBefore(0),
  },
  {
    id: 'l2',
    title: 'עוגת גבינה פירורים',
    category: 'cakes',
    price: 90,
    unit: 'עוגה שלמה, 24 ס״מ',
    description: 'עוגת גבינה גבוהה עם פירורי חמאה, בדיוק כמו של סבתא. מושלמת לשבועות ולאירוחים.',
    availability: 'preorder',
    noticeDays: 2,
    dietary: ['kosher'],
    sellerId: 's3',
    createdAt: daysBefore(0),
  },
  {
    id: 'l3',
    title: 'חלה מתוקה לשבת',
    category: 'breads',
    price: 22,
    unit: 'חלה גדולה',
    description: 'חלה קלועה עם שומשום, נאפית ביום שישי בבוקר. אפשר להזמין עד חמישי בערב.',
    availability: 'preorder',
    noticeDays: 1,
    dietary: ['kosher', 'parve'],
    sellerId: 's4',
    createdAt: daysBefore(1),
  },
  {
    id: 'l4',
    title: 'רוגלך שוקולד',
    category: 'pastries',
    price: 35,
    unit: 'קופסה של 20',
    description: 'רוגלך בצק שמרים עם מלית שוקולד עשירה. יוצאים מהתנור כל בוקר.',
    availability: 'ready',
    bakedAt: daysBefore(0),
    dietary: ['kosher', 'parve'],
    sellerId: 's2',
    createdAt: daysBefore(0),
  },
  {
    id: 'l5',
    title: 'עוגת יום הולדת מעוצבת',
    category: 'cakes',
    price: 180,
    unit: 'ל-12 סועדים',
    description: 'עיצוב לפי בקשה: שם, צבעים ודמות אהובה. ספרו לי מה חוגגים ונתכנן יחד.',
    availability: 'preorder',
    noticeDays: 7,
    dietary: ['kosher'],
    sellerId: 's4',
    createdAt: daysBefore(2),
  },
  {
    id: 'l6',
    title: 'מוס שוקולד בכוסות',
    category: 'desserts',
    price: 48,
    unit: 'מארז של 6',
    description: 'מוס שוקולד מריר ואוורירי, מוגש בכוסות אישיות. שומרים במקרר.',
    availability: 'ready',
    bakedAt: daysBefore(1),
    dietary: ['kosher', 'glutenFree'],
    sellerId: 's5',
    createdAt: daysBefore(1),
  },
  {
    id: 'l7',
    title: 'לחם מחמצת כפרי',
    category: 'breads',
    price: 32,
    unit: 'כיכר',
    description: 'מחמצת שתפחה 24 שעות, קרום פריך ופנים אוורירי. רק קמח, מים ומלח.',
    availability: 'ready',
    bakedAt: daysBefore(0),
    dietary: ['kosher', 'parve', 'vegan'],
    sellerId: 's1',
    createdAt: daysBefore(2),
  },
  {
    id: 'l8',
    title: 'בורקס גבינה ביתי',
    category: 'pastries',
    price: 40,
    unit: 'תבנית של 12',
    description: 'בצק עלים חמאה ומלית גבינות. אפשר לקבל אפוי או קפוא לאפייה בבית.',
    availability: 'preorder',
    noticeDays: 1,
    dietary: ['kosher'],
    sellerId: 's2',
    createdAt: daysBefore(3),
  },
  {
    id: 'l9',
    title: 'עוגיות טחינה',
    category: 'cookies',
    price: 20,
    unit: 'שקית של 15',
    description: 'עוגיות טחינה פריכות שנמסות בפה. בלי ביצים ובלי חמאה.',
    availability: 'ready',
    bakedAt: daysBefore(0),
    dietary: ['kosher', 'parve', 'vegan'],
    sellerId: 's5',
    createdAt: daysBefore(3),
  },
  {
    id: 'm1',
    title: 'עוגת שמרים שוקולד',
    category: 'cakes',
    price: 45,
    unit: 'עוגה שלמה',
    description: 'עוגת שמרים עם שוקולד וקינמון. נאפית לפי הזמנה או ביום חמישי.',
    availability: 'ready',
    bakedAt: daysBefore(0),
    dietary: ['kosher'],
    sellerId: 'me',
    createdAt: daysBefore(1),
  },
  {
    id: 'm2',
    title: 'עוגיות חמאה',
    category: 'cookies',
    price: 22,
    unit: 'שקית של 10',
    description: 'עוגיות חמאה פשוטות וטעימות, מושלמות לקפה.',
    availability: 'ready',
    bakedAt: daysBefore(1),
    dietary: ['kosher'],
    sellerId: 'me',
    createdAt: daysBefore(2),
  },
  {
    id: 'm3',
    title: 'טארט לימון',
    category: 'desserts',
    price: 85,
    unit: 'טארט 22 ס״מ',
    description: 'קרם לימון חמצמץ על בצק פריך, עם מרנג שרוף מלמעלה.',
    availability: 'preorder',
    noticeDays: 3,
    dietary: ['kosher'],
    sellerId: 'me',
    createdAt: daysBefore(0),
  },
];

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

export const initialNotifications: AppNotification[] = [
  {
    id: 'n1',
    kind: 'tradeConfirm',
    title: 'רונית סימנה שהעסקה הושלמה',
    body: 'החלה המתוקה לשבת נמסרה? אשרו גם אתם, ושניכם תקבלו 20 נקודות.',
    createdAt: minutesAgo(20),
    read: false,
    href: '/trade/d1',
  },
  {
    id: 'n2',
    kind: 'newListing',
    title: 'דנה פרסמה מאפה חדש',
    body: 'לחם מחמצת כפרי, נאפה הבוקר. 350 מ׳ ממך.',
    createdAt: minutesAgo(75),
    read: false,
    href: '/product/l7',
  },
  {
    id: 'n3',
    kind: 'rating',
    title: 'קיבלת דירוג חדש: 5 כוכבים',
    body: 'יוסי על עוגיות החמאה שלך: ״טעים כמו אצל סבתא״.',
    createdAt: minutesAgo(60 * 26),
    read: true,
    href: '/product/m2',
  },
  {
    id: 'n4',
    kind: 'preorder',
    title: 'תזכורת להזמנה מראש',
    body: 'עוגת הגבינה של מיכל צריכה הזמנה יומיים מראש. רוצים אותה לשישי?',
    createdAt: minutesAgo(60 * 50),
    read: true,
    href: '/product/l2',
  },
  {
    id: 'n5',
    kind: 'level',
    title: 'עלית לרמה 3: יוצא מהתנור',
    body: 'כל הכבוד! עוד 160 נקודות לרמה 4.',
    createdAt: minutesAgo(60 * 24 * 5),
    read: true,
    href: '/profile',
  },
];

/** Demo trades: one waiting for my confirmation, one completed that I haven't rated yet. */
export const initialTrades: Trade[] = [
  {
    id: 'd1',
    listingId: 'l3',
    listingTitle: 'חלה מתוקה לשבת',
    listingCategory: 'breads',
    role: 'buyer',
    otherId: 's4',
    otherName: 'רונית שגיא',
    iConfirmed: false,
    otherConfirmed: true,
    createdAt: minutesAgo(20),
    iRated: false,
    xpAwarded: false,
    canRate: true,
  },
  {
    id: 'd2',
    listingId: 'm2',
    listingTitle: 'עוגיות חמאה',
    listingCategory: 'cookies',
    role: 'seller',
    otherId: 's2',
    otherName: 'יוסי לוי',
    iConfirmed: true,
    otherConfirmed: true,
    completedAt: minutesAgo(60 * 30),
    createdAt: minutesAgo(60 * 32),
    iRated: false,
    xpAwarded: true,
    canRate: true,
  },
];

/** Demo only: what the operator's moderation screen looks like with a couple of reports. */
export const initialAdminReports: AdminReport[] = [
  {
    id: 'r1',
    createdAt: new Date(Date.now() - 40 * 60_000).toISOString(),
    reason: 'unsafe_food',
    details: 'הקרם היה חמוץ, נראה שהעוגה לא נשמרה במקרר',
    status: 'open',
    listingId: 'l2',
    listingTitle: 'עוגת גבינה פירורים',
    listingActive: true,
    listingCategory: 'cakes',
    reportedUserId: 's3',
    reportedName: 'מיכל אברהם',
    reportedSuspended: false,
    reporterName: 'יוסי לוי',
    openOnTarget: 1,
  },
  {
    id: 'r2',
    createdAt: new Date(Date.now() - 26 * 3600_000).toISOString(),
    reason: 'spam',
    details: null,
    status: 'dismissed',
    listingId: 'l4',
    listingTitle: 'רוגלך שוקולד',
    listingActive: true,
    listingCategory: 'pastries',
    reportedUserId: 's2',
    reportedName: 'יוסי לוי',
    reportedSuspended: false,
    reporterName: 'עמית ברק',
    openOnTarget: 0,
  },
];

/** Demo only: the signed-in baker's store link. */
export const initialMyStore: MyStore = { slug: 'itai', note: 'איסוף מהבית ברחוב הדקל. אפשר לתאם שעה בוואטסאפ.' };

/** Demo only: public store links of the sample bakers. */
export const demoStoreSlugs: Record<string, string> = { dana: 's1', yossi: 's2', michal: 's3', ronit: 's4', amit: 's5' };

function dateIn(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Demo only: orders the signed-in baker received from their store page. */
export function makeInitialOrders(): Order[] {
  const created = (hoursAgo: number) => new Date(Date.now() - hoursAgo * 3600_000).toISOString();
  return [
    {
      id: 'o1',
      buyerName: 'נועה לוי',
      buyerPhone: '052-765-4321',
      pickupDate: dateIn(0),
      pickupTime: '17:30',
      note: 'בלי אגוזים בבקשה',
      total: 90,
      paid: true,
      status: 'new',
      createdAt: created(20),
      items: [{ listingId: 'm1', title: 'עוגת שמרים שוקולד', unit: 'עוגה שלמה', unitPrice: 45, quantity: 2 }],
    },
    {
      id: 'o2',
      buyerName: 'יואב כהן',
      buyerPhone: '054-111-2222',
      pickupDate: dateIn(0),
      pickupTime: '18:00',
      note: null,
      total: 45,
      paid: false,
      status: 'new',
      createdAt: created(5),
      items: [{ listingId: 'm1', title: 'עוגת שמרים שוקולד', unit: 'עוגה שלמה', unitPrice: 45, quantity: 1 }],
    },
    {
      id: 'o3',
      buyerName: 'שירה אבני',
      buyerPhone: '050-333-4444',
      pickupDate: dateIn(1),
      pickupTime: '10:00',
      note: 'ליום הולדת, אפשר לכתוב "מזל טוב תמר"?',
      total: 130,
      paid: false,
      status: 'new',
      createdAt: created(2),
      items: [
        { listingId: 'm3', title: 'טארט לימון', unit: 'טארט 22 ס״מ', unitPrice: 85, quantity: 1 },
        { listingId: 'm1', title: 'עוגת שמרים שוקולד', unit: 'עוגה שלמה', unitPrice: 45, quantity: 1 },
      ],
    },
  ];
}
