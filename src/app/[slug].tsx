import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Link, Stack, useLocalSearchParams } from 'expo-router';
import { ArrowRight, CalendarClock, Check, Flame, Minus, Plus, Store } from 'lucide-react-native';

import { AppText, BakeryArt, Button, CategoryArt, Chip, EmptyState, Input, Pill, Screen, WhatsAppIcon } from '@/components';
import { DIETARY_LABELS } from '@/data/categories';
import type { Listing, PlacedOrder, PublicStore } from '@/data/types';
import { errorMessage } from '@/lib/api';
import { formatPhoneInput, formatPrice, isValidIsraeliMobile, noticeLabel, pickupDayLabel } from '@/lib/format';
import {
  cartCount,
  cartHasNoPickupDay,
  cartLines,
  cartTotal,
  MAX_QUANTITY,
  orderWhatsAppText,
  pickupDays,
  pickupTimes,
  type Cart,
} from '@/lib/order';
import { ltr } from '@/lib/rtl';
import { openWhatsApp } from '@/lib/whatsapp';
import { useAppStore } from '@/store/AppStore';
import { border, colors, radius, spacing } from '@/theme';

type Step = 'menu' | 'checkout' | 'done';

/**
 * A baker's public store page: shuky…/<slug>. Opens without signing up, so the baker can share
 * it in the neighborhood WhatsApp group. Buyers pick items, a pickup day and time, and leave only
 * a name and phone at the end.
 */
export default function StorePage() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { loadPublicStore } = useAppStore();
  const [store, setStore] = useState<PublicStore | null | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [cart, setCart] = useState<Cart>({});
  const [step, setStep] = useState<Step>('menu');
  const [placed, setPlaced] = useState<{ order: PlacedOrder; date: string; time: string; name: string; cart: Cart } | null>(
    null,
  );

  useEffect(() => {
    let cancelled = false;
    if (!slug) return;
    loadPublicStore(slug)
      .then((s) => !cancelled && setStore(s))
      .catch((e) => !cancelled && setLoadError(errorMessage(e)));
    return () => {
      cancelled = true;
    };
  }, [slug, loadPublicStore]);

  const title = store ? `${store.name} · שוקי` : 'שוקי';

  if (store === undefined && !loadError) {
    return (
      <Screen>
        <Stack.Screen options={{ title }} />
        <View style={styles.center}>
          <ActivityIndicator color={colors.cherry} />
        </View>
      </Screen>
    );
  }

  if (!store) {
    return (
      <Screen>
        <Stack.Screen options={{ title }} />
        <View style={styles.center}>
          <EmptyState
            icon={Store}
            art="breads"
            title={loadError ? 'לא הצלחנו לטעון את החנות' : 'החנות לא נמצאה'}
            message={loadError ?? 'אולי הלינק השתנה. כדאי לבקש מהאופה לינק חדש.'}
          />
        </View>
      </Screen>
    );
  }

  const setQty = (id: string, qty: number) =>
    setCart((prev) => {
      const next = { ...prev };
      if (qty <= 0) delete next[id];
      else next[id] = Math.min(MAX_QUANTITY, qty);
      return next;
    });

  return (
    <Screen>
      <Stack.Screen options={{ title }} />
      {step === 'menu' ? (
        <Menu store={store} cart={cart} setQty={setQty} onNext={() => setStep('checkout')} />
      ) : step === 'checkout' ? (
        <Checkout
          store={store}
          cart={cart}
          setQty={setQty}
          onBack={() => setStep('menu')}
          onPlaced={(order, date, time, name) => {
            setPlaced({ order, date, time, name, cart });
            setCart({});
            setStep('done');
          }}
        />
      ) : placed ? (
        <Done
          store={store}
          placed={placed}
          onAgain={() => {
            setPlaced(null);
            setStep('menu');
          }}
        />
      ) : null}
    </Screen>
  );
}

// -----------------------------------------------------------------------------
// Step 1: the menu
// -----------------------------------------------------------------------------
function Menu({
  store,
  cart,
  setQty,
  onNext,
}: {
  store: PublicStore;
  cart: Cart;
  setQty: (id: string, qty: number) => void;
  onNext: () => void;
}) {
  const count = cartCount(cart);
  const total = cartTotal(cart, store.listings);
  const ready = store.listings.filter((l) => l.availability !== 'preorder');
  const preorder = store.listings.filter((l) => l.availability === 'preorder');

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={styles.body}>
        <AppText variant="tagline" color={colors.brand} style={styles.brand}>
          שוקי
        </AppText>
        <View style={styles.baker}>
          <View style={styles.avatar}>
            <AppText variant="title" color={colors.crustDark}>
              {store.name.charAt(0)}
            </AppText>
          </View>
          <View style={styles.bakerText}>
            <AppText variant="display" accessibilityRole="header">
              {store.name}
            </AppText>
            <AppText variant="small" color={colors.muted}>
              {`אופה ביתית · ${store.community}`}
            </AppText>
          </View>
        </View>
        {store.note ? (
          <View style={styles.note}>
            <AppText variant="small" color={colors.crustDark}>
              {store.note}
            </AppText>
          </View>
        ) : null}

        {store.listings.length === 0 ? (
          <EmptyState
            icon={Store}
            art="cookies"
            title="אין כרגע מאפים להזמנה"
            message={`${store.name.split(' ')[0]} עוד לא פרסמ/ה מאפים. כדאי לבדוק שוב בקרוב.`}
          />
        ) : null}

        {ready.length > 0 ? (
          <Section title="מוכן עכשיו">
            {ready.map((l) => (
              <ItemRow key={l.id} listing={l} qty={cart[l.id] ?? 0} setQty={setQty} />
            ))}
          </Section>
        ) : null}
        {preorder.length > 0 ? (
          <Section title="בהזמנה מראש">
            {preorder.map((l) => (
              <ItemRow key={l.id} listing={l} qty={cart[l.id] ?? 0} setQty={setQty} />
            ))}
          </Section>
        ) : null}

        <AppText variant="caption" color={colors.muted} center style={styles.fine}>
          {'אין צורך בהרשמה. שם וטלפון נבקש רק בשליחת ההזמנה, והם עוברים לאופה בלבד. '}
          <Link href="/legal/privacy" style={styles.link}>
            מדיניות פרטיות
          </Link>
        </AppText>
      </ScrollView>

      {count > 0 ? (
        <View style={styles.footer}>
          <Button
            label={`המשך להזמנה · ${count === 1 ? 'פריט אחד' : `${count} פריטים`} · ${formatPrice(total)}`}
            onPress={onNext}
          />
        </View>
      ) : null}
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="section" accessibilityRole="header">
        {title}
      </AppText>
      {children}
    </View>
  );
}

function ItemRow({ listing, qty, setQty }: { listing: Listing; qty: number; setQty: (id: string, qty: number) => void }) {
  const preorder = listing.availability === 'preorder';
  return (
    <View style={[styles.item, qty > 0 ? styles.itemSelected : null]}>
      <CategoryArt
        category={listing.category}
        photoUri={listing.photoUri}
        photoKey={listing.photoPath}
        artSize={64}
        style={styles.thumb}
      />
      <View style={styles.itemText}>
        <AppText variant="cardTitle" numberOfLines={2}>
          {listing.title}
        </AppText>
        {listing.description ? (
          <AppText variant="caption" color={colors.muted} numberOfLines={2}>
            {listing.description}
          </AppText>
        ) : null}
        <View style={styles.itemMeta}>
          <AppText variant="price" color={colors.cherry}>
            {formatPrice(listing.price)}
          </AppText>
          {listing.unit ? (
            <AppText variant="caption" color={colors.muted}>
              {listing.unit}
            </AppText>
          ) : null}
        </View>
        <View style={styles.tags}>
          <Pill
            size="sm"
            tone={preorder ? 'honey' : 'crust'}
            icon={preorder ? CalendarClock : Flame}
            label={preorder ? `להזמין ${noticeLabel(listing.noticeDays ?? 1)}` : 'מוכן עכשיו'}
          />
          {listing.dietary.slice(0, 2).map((t) => (
            <Pill key={t} size="sm" tone="neutral" label={DIETARY_LABELS[t]} style={styles.dietary} />
          ))}
        </View>
      </View>
      <Stepper title={listing.title} qty={qty} onChange={(q) => setQty(listing.id, q)} />
    </View>
  );
}

function Stepper({ title, qty, onChange }: { title: string; qty: number; onChange: (q: number) => void }) {
  if (qty === 0) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`הוספת ${title}`}
        onPress={() => onChange(1)}
        hitSlop={6}
        style={({ pressed }) => [styles.add, pressed ? { opacity: 0.85 } : null]}
      >
        <Plus size={20} color={colors.white} strokeWidth={2.5} />
      </Pressable>
    );
  }
  return (
    <View style={styles.stepper} accessibilityLabel={`${title}: ${qty}`}>
      <Pressable accessibilityRole="button" accessibilityLabel={`עוד ${title}`} onPress={() => onChange(qty + 1)} hitSlop={6} style={styles.stepBtn}>
        <Plus size={18} color={colors.cherry} strokeWidth={2.5} />
      </Pressable>
      <AppText variant="bodyMedium">{qty}</AppText>
      <Pressable accessibilityRole="button" accessibilityLabel={`פחות ${title}`} onPress={() => onChange(qty - 1)} hitSlop={6} style={styles.stepBtn}>
        <Minus size={18} color={colors.cherry} strokeWidth={2.5} />
      </Pressable>
    </View>
  );
}

// -----------------------------------------------------------------------------
// Step 2: when, and who
// -----------------------------------------------------------------------------
function Checkout({
  store,
  cart,
  setQty,
  onBack,
  onPlaced,
}: {
  store: PublicStore;
  cart: Cart;
  setQty: (id: string, qty: number) => void;
  onBack: () => void;
  onPlaced: (order: PlacedOrder, date: string, time: string, name: string) => void;
}) {
  const { placeOrder } = useAppStore();
  const lines = cartLines(cart, store.listings);
  const total = cartTotal(cart, store.listings);
  const days = useMemo(() => pickupDays(cart, store.listings), [cart, store.listings]);
  const noDay = cartHasNoPickupDay(cart, store.listings);
  const [date, setDate] = useState<string | null>(() => days.find((d) => d.enabled)?.date ?? null);
  const [time, setTime] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dateOk = !!date && days.some((d) => d.date === date && d.enabled);
  const times = date ? pickupTimes(date) : [];
  const timeOk = !!time && times.includes(time);
  const nameOk = name.trim().length >= 2;
  const phoneOk = isValidIsraeliMobile(phone);
  const canSend = lines.length > 0 && dateOk && timeOk && nameOk && phoneOk && !sending;

  const missing = !dateOk
    ? 'בחרו יום איסוף'
    : !timeOk
      ? 'בחרו שעת איסוף'
      : !nameOk
        ? 'כתבו את השם שלכם'
        : !phoneOk
          ? 'כתבו מספר נייד'
          : null;

  const send = async () => {
    if (!canSend || !date || !time) return;
    setSending(true);
    setError(null);
    try {
      const order = await placeOrder(store.slug, {
        items: lines.map(({ listing, quantity }) => ({ listingId: listing.id, quantity })),
        pickupDate: date,
        pickupTime: time,
        name,
        phone,
        note,
      });
      onPlaced(order, date, time, name.trim());
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <View style={styles.checkoutHeader}>
          <Pressable accessibilityRole="button" accessibilityLabel="חזרה לתפריט" onPress={onBack} hitSlop={8} style={styles.back}>
            <ArrowRight size={22} color={colors.ink} />
          </Pressable>
          <AppText variant="heading" accessibilityRole="header">
            {`ההזמנה שלך מ${store.name.split(' ')[0]}`}
          </AppText>
        </View>

        <View style={styles.card}>
          {lines.map(({ listing, quantity }) => (
            <View key={listing.id} style={styles.line}>
              <AppText variant="body" style={styles.lineTitle} numberOfLines={1}>
                {listing.title}
              </AppText>
              <Stepper title={listing.title} qty={quantity} onChange={(q) => setQty(listing.id, q)} />
              <AppText variant="bodyMedium" style={styles.linePrice}>
                {formatPrice(listing.price * quantity)}
              </AppText>
            </View>
          ))}
          <View style={[styles.line, styles.totalLine]}>
            <AppText variant="bodyMedium">סה״כ</AppText>
            <AppText variant="price" color={colors.cherry}>
              {formatPrice(total)}
            </AppText>
          </View>
          <AppText variant="caption" color={colors.muted}>
            התשלום ישירות לאופה, באיסוף או בהעברה.
          </AppText>
        </View>

        <Section title="מתי לאסוף?">
          {noDay ? (
            <AppText variant="small" color={colors.cherryDark}>
              המאפים המוכנים צריכים איסוף בימים הקרובים, והמאפים בהזמנה מראש מאוחר יותר. כדאי לשלוח שתי הזמנות נפרדות.
            </AppText>
          ) : null}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow} style={styles.chipsScroll}>
            {days.map((d) => (
              <Chip
                key={d.date}
                label={pickupDayLabel(d.date)}
                selected={date === d.date}
                disabled={!d.enabled}
                onPress={() => {
                  setDate(d.date);
                  setTime(null);
                }}
              />
            ))}
          </ScrollView>
        </Section>

        {dateOk ? (
          <Section title="באיזו שעה?">
            {times.length === 0 ? (
              <AppText variant="small" color={colors.muted}>
                היום כבר מאוחר מדי. בחרו יום אחר.
              </AppText>
            ) : (
              <View style={styles.timesWrap}>
                {times.map((t) => (
                  <Chip key={t} label={ltr(t)} accessibilityLabel={t} selected={time === t} onPress={() => setTime(t)} />
                ))}
              </View>
            )}
          </Section>
        ) : null}

        <Section title="הפרטים שלך">
          <Input label="שם" placeholder="למשל: נועה כהן" value={name} onChangeText={setName} maxLength={40} autoComplete="name" />
          <Input
            label="טלפון נייד"
            placeholder="050-123-4567"
            value={phone}
            onChangeText={(t) => setPhone(formatPhoneInput(t))}
            keyboardType="phone-pad"
            autoComplete="tel"
            ltrValue
          />
          <Input
            label="הערה לאופה (לא חובה)"
            placeholder="אלרגיות, ברכה על העוגה…"
            value={note}
            onChangeText={setNote}
            maxLength={300}
            multiline
          />
        </Section>

        {error ? (
          <AppText variant="small" color={colors.cherryDark} center>
            {error.split('\n')[0]}
          </AppText>
        ) : null}

        <Button
          label={`שליחת ההזמנה · ${formatPrice(total)}`}
          onPress={send}
          loading={sending}
          disabled={!canSend}
        />
        {missing && !sending ? (
          <AppText variant="caption" color={colors.muted} center>
            {missing}
          </AppText>
        ) : null}
        <AppText variant="caption" color={colors.muted} center>
          {`השם והטלפון עוברים ל${store.name.split(' ')[0]} בלבד, כדי לתאם את האיסוף.`}
        </AppText>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// -----------------------------------------------------------------------------
// Step 3: sent
// -----------------------------------------------------------------------------
function Done({
  store,
  placed,
  onAgain,
}: {
  store: PublicStore;
  placed: { order: PlacedOrder; date: string; time: string; name: string; cart: Cart };
  onAgain: () => void;
}) {
  const first = store.name.split(' ')[0];
  const lines = cartLines(placed.cart, store.listings);
  const pickup = pickupDayLabel(placed.date);
  const sendWhatsApp = () => {
    if (!placed.order.sellerPhone) return;
    openWhatsApp(
      placed.order.sellerPhone,
      orderWhatsAppText({
        bakerName: store.name,
        buyerName: placed.name,
        lines: lines.map(({ listing, quantity }) => ({ title: listing.title, quantity })),
        pickupLabel: pickup,
        pickupTime: placed.time,
        total: placed.order.total,
      }),
    ).catch(() => {});
  };

  return (
    <ScrollView contentContainerStyle={[styles.body, styles.doneBody]}>
      <View style={styles.doneCircle}>
        <BakeryArt category="cakes" size={120} background={colors.cherryLight} />
        <View style={styles.doneCheck}>
          <Check size={22} color={colors.white} strokeWidth={3} />
        </View>
      </View>
      <AppText variant="display" center accessibilityRole="header">
        ההזמנה נשלחה!
      </AppText>
      <AppText variant="body" color={colors.muted} center>
        {`ההזמנה הגיעה ל${first}. אם צריך לתאם משהו, יחזרו אליך לטלפון.`}
      </AppText>

      <View style={styles.card}>
        {lines.map(({ listing, quantity }) => (
          <View key={listing.id} style={styles.line}>
            <AppText variant="bodyMedium" color={colors.cherry} style={styles.qty}>
              {ltr(`${quantity} ×`)}
            </AppText>
            <AppText variant="body" style={styles.lineTitle}>
              {listing.title}
            </AppText>
          </View>
        ))}
        <View style={[styles.line, styles.totalLine]}>
          <AppText variant="bodyMedium">{`איסוף: ${pickup}, ${placed.time}`}</AppText>
          <AppText variant="price" color={colors.cherry}>
            {formatPrice(placed.order.total)}
          </AppText>
        </View>
      </View>

      {placed.order.sellerPhone ? (
        <Button
          label={`שליחה גם בוואטסאפ ל${first}`}
          variant="sage"
          icon={<WhatsAppIcon size={22} />}
          onPress={sendWhatsApp}
        />
      ) : null}
      <Button label="הזמנה נוספת" variant="secondary" onPress={onAgain} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.screen },
  body: {
    gap: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
    paddingHorizontal: spacing.screen,
  },
  brand: { alignSelf: 'flex-start' },
  baker: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.crustLight,
  },
  bakerText: { flex: 1, alignItems: 'flex-start', gap: 2 },
  note: { padding: spacing.md, backgroundColor: colors.dough, borderRadius: radius.lg },
  section: { gap: spacing.sm },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    backgroundColor: colors.white,
    borderWidth: border.hairline,
    borderColor: colors.line,
    borderRadius: radius.xl,
  },
  itemSelected: { borderColor: colors.cherry },
  thumb: { width: 84, height: 84, borderRadius: radius.lg },
  itemText: { flex: 1, gap: 4, alignItems: 'flex-start' },
  itemMeta: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  dietary: { borderWidth: border.hairline, borderColor: colors.line },
  add: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cherry,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 4,
    height: 40,
    borderRadius: 20,
    borderWidth: border.input,
    borderColor: colors.cherry,
    backgroundColor: colors.white,
  },
  stepBtn: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  footer: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.screen,
    backgroundColor: colors.cream,
    borderTopWidth: border.hairline,
    borderTopColor: colors.line,
  },
  fine: { marginTop: spacing.sm },
  link: { color: colors.cherry, textDecorationLine: 'underline' },
  checkoutHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderWidth: border.hairline,
    borderColor: colors.line,
  },
  card: {
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.white,
    borderWidth: border.hairline,
    borderColor: colors.line,
    borderRadius: radius.xl,
  },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  lineTitle: { flex: 1 },
  qty: { minWidth: 32 },
  linePrice: { minWidth: 56 },
  totalLine: {
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    borderTopWidth: border.hairline,
    borderTopColor: colors.line,
  },
  chipsScroll: { marginHorizontal: -spacing.screen, flexGrow: 0 },
  chipsRow: { gap: spacing.xs, paddingHorizontal: spacing.screen },
  timesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  doneBody: { alignItems: 'stretch', paddingTop: spacing.xxl },
  doneCircle: {
    alignSelf: 'center',
    width: 160,
    height: 160,
    borderRadius: 80,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cherryLight,
  },
  doneCheck: {
    position: 'absolute',
    bottom: 8,
    end: 8,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.sage,
    borderWidth: 3,
    borderColor: colors.white,
  },
});
