# Shuky (שוקי): marketing brief

This file gives a new Claude Code chat (or a designer) everything needed to make marketing material,
such as a short promo video, without having been part of building the app. Read it first, then look
at the screenshots in `marketing/screens/` and the real UI code listed at the bottom.

## What it is, in one sentence

**שוקי = לינק הזמנות לאופות ביתיות.** The baker gets a personal link (`shuky.itaydalumi4.workers.dev/<name>`)
and sends it in the neighbourhood WhatsApp group. Neighbours open it, choose cakes, a pickup day and hour, leave
a name and phone, and the order lands in the baker's list. No app, no sign-up for the buyer.

## Who it's for

- **Main audience (the one we sell to): home bakers** in one community (pilot: להבים). They already sell through
  WhatsApp and Instagram messages, and lose track of who ordered what, for when, and who paid.
- **Secondary: the neighbours who buy.** They only ever see the store page, and it should feel effortless.

## The problem → the promise

| Before (WhatsApp chaos) | With Shuky |
| --- | --- |
| Orders scattered across chats and voice notes | All orders in one list, sorted by pickup day |
| "Wait, how many chocolate babkas for Friday?" | A **"כמה לאפות"** card adds up exactly what to bake per day |
| Chasing who paid | One tap: **שולם / לא שולם** |
| Customers ask "what do you have?" again and again | One link with the menu, prices and pickup hours |
| Buyers need to download something | Buyer just opens a link. No app, no account |

**Core line ideas (Hebrew, pick or riff):**
- "כל ההזמנות במקום אחד. בלי לרדוף אחרי הודעות."
- "שולחים לינק אחד בקבוצה, וההזמנות מגיעות מסודרות."
- "תאפי. שוקי יעשה סדר."
- "הלקוחות מזמינים בלי אפליקציה ובלי הרשמה."
- Call to action: **"פותחים לינק בחינם, תוך דקה"** + the address.

## The story the screens tell (in order)

Screens are 390×844 (phone), captured at 3× in `marketing/screens/`:

1. `10-welcome.png`: logo and opening screen.
2. `09-baker-link.png`: the baker's link, with a big green "שליחה בוואטסאפ" button.
3. `01-store-menu.png`: what the neighbour sees: the baker's name, "מוכן עכשיו" and "בהזמנה מראש" sections.
4. `02-store-cart.png`: tapping + adds items; a sticky "המשך להזמנה" bar shows the total.
5. `03-checkout-day-time.png`: choosing pickup day and hour.
6. `04-checkout-details.png`: name, phone and a note ("ליום הולדת 🎂"), then send.
7. `05-order-sent.png`: "ההזמנה נשלחה!" with an optional WhatsApp confirmation.
8. `06-baker-orders.png`: **the hero screen.** Day tabs, the "כמה לאפות" summary, and order cards with
   שולם / נאסף / וואטסאפ / חיוג.
9. `08-baker-products.png`: managing the menu.

Suggested video arc (30–45 seconds, vertical 9:16 for WhatsApp Status, Reels and TikTok; also a 1:1 cut):
the chaos of WhatsApp messages → one link shared in the group → a neighbour orders in 3 taps → the baker's
calm, organised order list with "כמה לאפות" → CTA.

## Must-have segment: "how it works" (before → after)

A short segment that explains the solution **without ever saying "הבעיה" or "הכאב"**. The viewer gets it from
the contrast between today's mess and the order Shuky brings. Show each line on screen (or as voice-over) for
3–4 seconds, about 14 seconds in all. Use this exact text:

1. "הזמנות בהודעות פרטיות, בתגובות בקבוצה, ב'אפשר עוד 2 חלות?'..."
2. "עם שוקי שולחים לינק אחד לקבוצה."
3. "השכנים מזמינים בקליק, בלי אפליקציה ובלי הרשמה."
4. "ואת מקבלת רשימה מסודרת: כמה לאפות, מי שילם ומי אסף."

Visuals:

- **Line 1: the mess.** A crowded, chaotic WhatsApp-style chat: overlapping bubbles, private messages, group
  replies, voice-note blobs, notification badges piling up, a bit of motion and noise. It's a generic chat look
  made from scratch, not real WhatsApp branding or screenshots, with fictional names.
- **Line 2 onward: a clean cut to calm.** The noise stops and the chat clears away (wipe, or the bubbles
  collapse into a single link bubble). The background becomes Shuky's cream `#F8F0E3`, and there's one message
  with the store link.
- **Line 3:** the buyer store page in a phone frame: `01-store-menu.png`, then `02-store-cart.png`,
  then `05-order-sent.png` (taps on + and on send).
- **Line 4:** the baker's list, `06-baker-orders.png`. Highlight in turn the "כמה לאפות" card, the
  "שולם" button, then "נאסף".

The contrast does the explaining: busy, cramped and fast before; spacious, warm and steady after.

## Brand

- **Colours** (from `src/theme/tokens.ts`):
  - Cream background `#F8F0E3`
  - Terracotta (main / buttons) `#B8571F`, dark `#8A3F14`, light `#F6E0D0`
  - Dough `#F1E2CC`, lines `#EADBC4`, muted text `#716153`
  - WhatsApp green is used only on WhatsApp buttons.
- **Fonts:** Rubik for body text, Fredoka for headings and the wordmark. Both are on Google Fonts. Hebrew
  is right-to-left everywhere.
- **Logo:** `docs/brand/logo.svg` and `docs/brand/logo-wordmark.png`; app icon `assets/icon.png`.
- **Illustrations:** flat, friendly bakery drawings (a cake slice with a cherry, a croissant, cookies, a cupcake) in
  `src/components/BakeryArt.tsx` (SVG, so they can be reused at any size).
- **Feel:** warm, homey, neighbourly, calm. Like a clean kitchen counter, not a tech startup.

## Tone of voice

Hebrew, simple, warm, short sentences, speaking to the baker as a neighbour ("את/ה"). Light humour is OK. No
jargon ("פלטפורמה", "SaaS", "דיגיטציה").

## Don'ts

- Don't show or mention **points, XP, levels or "deal confirmation"**. They were cut from the product.
- Don't show the old marketplace / search / home feed screens.
- Don't promise payments inside the app (payment is arranged directly; the baker only marks "שולם").
- Don't promise delivery: it's **pickup** (איסוף).
- Don't use real customer names or phone numbers. The demo names in the screenshots (נועה לוי, יואב כהן…) are fictional.
- Don't call it free forever; say "בחינם" only for opening a link now.

## Real UI, if you need to rebuild a screen in motion

- Store page (buyer): `src/app/[slug].tsx`
- Orders (baker): `src/app/(app)/(tabs)/orders.tsx`
- Products: `src/app/(app)/(tabs)/products.tsx`
- My link: `src/app/(app)/(tabs)/link.tsx`
- Theme tokens: `src/theme/tokens.ts`
- Live site: https://shuky.itaydalumi4.workers.dev (demo data can be seen by running the app locally
  with `npx expo start --web` without Supabase keys; the demo baker's store is at `/itai`).
