import { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Bell, Check, CircleCheck, ClipboardList, MessageCircle, Phone, X } from 'lucide-react-native';

import { AppText, Button, Chip, EmptyState, IconButton, Pill, Screen } from '@/components';
import type { Order } from '@/data/types';
import { errorMessage } from '@/lib/api';
import { confirmAction } from '@/lib/confirm';
import { daysFromToday, formatPrice, pickupDayLabel } from '@/lib/format';
import { bakeTotals, daySummary, defaultOrderDay, orderDays, ordersOn } from '@/lib/order';
import { ltr } from '@/lib/rtl';
import { toInternationalIL } from '@/lib/whatsapp';
import { useAppStore } from '@/store/AppStore';
import { border, colors, radius, spacing } from '@/theme';

/** הזמנות: orders from the store link, per pickup day, with "how much to bake". */
export default function OrdersScreen() {
  const { orders, refreshOrders, unreadCount, myStore } = useAppStore();
  const today = daysFromToday(0);
  const [day, setDay] = useState(() => defaultOrderDay(orders, today));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    refreshOrders().catch((e) => setError(errorMessage(e)));
  }, [refreshOrders]);

  const days = useMemo(() => orderDays(orders, today), [orders, today]);
  const dayOrders = useMemo(() => ordersOn(orders, day), [orders, day]);
  const bake = useMemo(() => bakeTotals(dayOrders), [dayOrders]);
  const summary = useMemo(() => daySummary(dayOrders), [dayOrders]);

  const refresh = async () => {
    setRefreshing(true);
    setError(null);
    try {
      await refreshOrders();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <Screen edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.body}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.cherry} />}
      >
        <View style={styles.header}>
          <AppText variant="heading" accessibilityRole="header">
            הזמנות
          </AppText>
          <IconButton
            icon={Bell}
            accessibilityLabel={unreadCount > 0 ? `התראות, ${unreadCount} חדשות` : 'התראות'}
            badge={unreadCount > 0}
            onPress={() => router.push('/notifications')}
          />
        </View>

        {error ? (
          <AppText variant="small" color={colors.cherryDark}>
            {error.split('\n')[0]}
          </AppText>
        ) : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.daysScroll} contentContainerStyle={styles.daysRow}>
          {days.map((d) => {
            const n = ordersOn(orders, d).filter((o) => o.status !== 'cancelled').length;
            return (
              <Chip
                key={d}
                label={n > 0 ? `${pickupDayLabel(d)} (${n})` : pickupDayLabel(d)}
                selected={day === d}
                onPress={() => setDay(d)}
              />
            );
          })}
        </ScrollView>

        {dayOrders.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            art="cookies"
            title={orders.length === 0 ? 'עוד אין הזמנות' : 'אין הזמנות ליום הזה'}
            message={
              myStore.slug
                ? 'שולחים את הלינק בקבוצת הוואטסאפ של השכונה, וההזמנות יגיעו לכאן'
                : 'יוצרים לינק לחנות ושולחים אותו לשכנים. ההזמנות יגיעו לכאן מסודרות לפי יום'
            }
            action={<Button label={myStore.slug ? 'לשיתוף הלינק' : 'יצירת הלינק'} onPress={() => router.navigate('/link')} />}
          />
        ) : (
          <>
            <View style={styles.bakeCard}>
              <AppText variant="section" color={colors.crustDark}>
                כמה לאפות
              </AppText>
              {bake.map((l) => (
                <View key={l.key} style={styles.bakeLine}>
                  <AppText variant="price" color={colors.crustDark} style={styles.bakeQty}>
                    {ltr(`${l.quantity} ×`)}
                  </AppText>
                  <AppText variant="bodyMedium" color={colors.ink} style={styles.flex} numberOfLines={1}>
                    {l.title}
                  </AppText>
                  {l.unit ? (
                    <AppText variant="caption" color={colors.muted}>
                      {l.unit}
                    </AppText>
                  ) : null}
                </View>
              ))}
              <View style={styles.summary}>
                <AppText variant="small" color={colors.crustDark}>
                  {`${summary.orders === 1 ? 'הזמנה אחת' : `${summary.orders} הזמנות`} · ${formatPrice(summary.total)}`}
                </AppText>
                <AppText variant="small" color={colors.crustDark}>
                  {summary.unpaid > 0 ? `עוד לא שולם: ${formatPrice(summary.unpaid)}` : 'הכל שולם'}
                </AppText>
              </View>
            </View>

            {dayOrders.map((o) => (
              <OrderCard key={o.id} order={o} />
            ))}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

function OrderCard({ order: o }: { order: Order }) {
  const { updateOrder } = useAppStore();
  const [error, setError] = useState<string | null>(null);
  const cancelled = o.status === 'cancelled';
  const done = o.status === 'done';

  const update = (patch: Parameters<typeof updateOrder>[1]) =>
    updateOrder(o.id, patch).catch((e) => setError(errorMessage(e)));

  const cancel = () =>
    confirmAction({
      title: `לבטל את ההזמנה של ${o.buyerName}?`,
      message: 'ההזמנה תסומן כמבוטלת ולא תיספר ב״כמה לאפות״. כדאי לעדכן את הקונה בוואטסאפ.',
      confirmLabel: 'ביטול ההזמנה',
      destructive: true,
      onConfirm: () => update({ status: 'cancelled' }),
    });

  const whatsapp = () =>
    Linking.openURL(
      `https://wa.me/${toInternationalIL(o.buyerPhone)}?text=${encodeURIComponent(`היי ${o.buyerName.split(' ')[0]}, לגבי ההזמנה שלך משוקי`)}`,
    ).catch(() => {});

  return (
    <View style={[styles.card, cancelled ? styles.cardCancelled : null]}>
      <View style={styles.cardTop}>
        <AppText variant="title" color={cancelled ? colors.muted : colors.ink} style={styles.time}>
          {ltr(o.pickupTime)}
        </AppText>
        <View style={styles.flex}>
          <AppText variant="bodyMedium" numberOfLines={1} style={cancelled ? styles.struck : null}>
            {o.buyerName}
          </AppText>
          <AppText variant="caption" color={colors.muted}>
            {ltr(o.buyerPhone)}
          </AppText>
        </View>
        <AppText variant="price" color={cancelled ? colors.muted : colors.cherry}>
          {formatPrice(o.total)}
        </AppText>
      </View>

      <View style={styles.items}>
        {o.items.map((i, k) => (
          <QtyLine key={`${i.title}-${k}`} quantity={i.quantity} title={i.title} muted={cancelled} />
        ))}
      </View>

      {o.note ? (
        <View style={styles.note}>
          <AppText variant="small">{`״${o.note}״`}</AppText>
        </View>
      ) : null}

      {error ? (
        <AppText variant="small" color={colors.cherryDark}>
          {error.split('\n')[0]}
        </AppText>
      ) : null}

      {cancelled ? (
        <View style={styles.actions}>
          <Pill size="sm" tone="neutral" label="בוטלה" />
          <Action icon={CircleCheck} label="שחזור" onPress={() => update({ status: 'new' })} />
        </View>
      ) : (
        <View style={styles.actions}>
          <Action
            icon={o.paid ? Check : CircleCheck}
            label={o.paid ? 'שולם' : 'סימון כשולם'}
            selected={o.paid}
            onPress={() => update({ paid: !o.paid })}
          />
          <Action
            icon={Check}
            label={done ? 'נאסף' : 'סימון כנאסף'}
            selected={done}
            onPress={() => update({ status: done ? 'new' : 'done' })}
          />
          <Action icon={MessageCircle} label="וואטסאפ" onPress={whatsapp} />
          <Action icon={Phone} label="חיוג" onPress={() => Linking.openURL(`tel:${o.buyerPhone.replace(/\D/g, '')}`).catch(() => {})} />
          <Action icon={X} label="ביטול" tone="danger" onPress={cancel} />
        </View>
      )}
    </View>
  );
}

/** "2 ×  עוגת שמרים": the quantity in its own text, so it reads right in Hebrew on every platform. */
function QtyLine({ quantity, title, muted }: { quantity: number; title: string; muted?: boolean }) {
  return (
    <View style={styles.qtyLine}>
      <AppText variant="bodyMedium" color={muted ? colors.muted : colors.cherry} style={styles.qty}>
        {ltr(`${quantity} ×`)}
      </AppText>
      <AppText variant="body" color={muted ? colors.muted : colors.ink} style={styles.flex}>
        {title}
      </AppText>
    </View>
  );
}

function Action({
  icon: Icon,
  label,
  onPress,
  selected,
  tone = 'neutral',
}: {
  icon: typeof Check;
  label: string;
  onPress: () => void;
  selected?: boolean;
  tone?: 'neutral' | 'danger';
}) {
  const color = selected ? colors.white : tone === 'danger' ? colors.cherryDark : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.action, selected ? styles.actionSelected : null, pressed ? { opacity: 0.8 } : null]}
    >
      <Icon size={16} color={color} strokeWidth={2.25} />
      <AppText variant="label" color={color}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: {
    gap: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xxl,
    paddingHorizontal: spacing.screen,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  daysScroll: { marginHorizontal: -spacing.screen, flexGrow: 0 },
  daysRow: { gap: spacing.xs, paddingHorizontal: spacing.screen },
  bakeCard: {
    gap: spacing.xs,
    padding: spacing.md,
    backgroundColor: colors.dough,
    borderRadius: radius.xl,
  },
  bakeLine: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  bakeQty: { minWidth: 44 },
  summary: {
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: border.hairline,
    borderTopColor: colors.line,
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  card: {
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.white,
    borderWidth: border.hairline,
    borderColor: colors.line,
    borderRadius: radius.xl,
  },
  cardCancelled: { backgroundColor: colors.cream },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  time: { minWidth: 76 },
  struck: { textDecorationLine: 'line-through' },
  items: { gap: 2, alignSelf: 'stretch' },
  qtyLine: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
  qty: { minWidth: 32 },
  note: { padding: spacing.sm, backgroundColor: colors.dough, borderRadius: radius.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, alignItems: 'center' },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: border.hairline,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  actionSelected: { backgroundColor: colors.sage, borderColor: colors.sage },
});
