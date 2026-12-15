import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, ScrollView, Share, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Copy, Eye, Pencil, Share2 } from 'lucide-react-native';

import { AppText, BakeryArt, Button, Input, Screen, WhatsAppIcon } from '@/components';
import { errorMessage } from '@/lib/api';
import { ltr, webDir } from '@/lib/rtl';
import { isValidSlug, storeShareText, storeUrl, storeUrlPrefix } from '@/lib/storeLink';
import { useAppStore } from '@/store/AppStore';
import { border, colors, radius, spacing } from '@/theme';

/** הלינק שלי: create the public store link and share it in the neighborhood WhatsApp group. */
export default function MyLinkScreen() {
  const { myStore, user, myListings } = useAppStore();
  const [editing, setEditing] = useState(false);
  const showForm = editing || !myStore.slug;

  return (
    <Screen edges={['top']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <AppText variant="heading" accessibilityRole="header">
            הלינק שלי
          </AppText>

          {showForm ? (
            <LinkForm onSaved={() => setEditing(false)} onCancel={myStore.slug ? () => setEditing(false) : undefined} />
          ) : myStore.slug ? (
            <ShareCard slug={myStore.slug} name={user.name} onEdit={() => setEditing(true)} />
          ) : null}

          {myStore.slug && myListings.length === 0 ? (
            <View style={styles.warn}>
              <AppText variant="small" color={colors.honeyDark}>
                עוד אין מאפים בחנות. כדאי להוסיף לפחות מאפה אחד לפני ששולחים את הלינק.
              </AppText>
              <Button label="מאפה חדש" variant="secondary" onPress={() => router.push('/listing/new')} />
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function ShareCard({ slug, name, onEdit }: { slug: string; name: string; onEdit: () => void }) {
  const url = storeUrl(slug);
  const [copied, setCopied] = useState(false);
  const text = storeShareText(name, slug);

  const shareWhatsApp = () => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`).catch(() => {});
  const copyOrShare = async () => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(url).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      return;
    }
    await Share.share({ message: text }).catch(() => {});
  };

  return (
    <>
      <View style={styles.hero}>
        <BakeryArt category="cakes" size={96} background={colors.dough} />
        <AppText variant="body" color={colors.crustDark} center>
          זה הדף שהשכנים רואים. שולחים אותו בקבוצת הוואטסאפ של השכונה, והם מזמינים בלי הרשמה ובלי אפליקציה.
        </AppText>
      </View>

      <View style={styles.urlCard} accessibilityLabel={`הלינק שלך: ${url}`}>
        <AppText variant="caption" color={colors.muted}>
          הלינק שלך
        </AppText>
        <AppText variant="price" color={colors.cherry} selectable {...webDir('ltr')} style={styles.url}>
          {ltr(url.replace(/^https?:\/\//, ''))}
        </AppText>
      </View>

      <Button label="שליחה בוואטסאפ" variant="sage" icon={<WhatsAppIcon size={22} />} onPress={shareWhatsApp} />
      <Button
        label={copied ? 'הלינק הועתק' : Platform.OS === 'web' ? 'העתקת הלינק' : 'שיתוף'}
        variant="secondary"
        icon={Platform.OS === 'web' ? <Copy size={20} color={colors.cherry} /> : <Share2 size={20} color={colors.cherry} />}
        onPress={copyOrShare}
      />
      <View style={styles.row}>
        <Button
          label="צפייה בדף"
          variant="secondary"
          icon={<Eye size={20} color={colors.cherry} />}
          onPress={() => router.push(`/${slug}`)}
          style={styles.half}
        />
        <Button
          label="עריכה"
          variant="secondary"
          icon={<Pencil size={20} color={colors.cherry} />}
          onPress={onEdit}
          style={styles.half}
        />
      </View>
    </>
  );
}

function LinkForm({ onSaved, onCancel }: { onSaved: () => void; onCancel?: () => void }) {
  const { myStore, saveMyStore } = useAppStore();
  const [slug, setSlug] = useState(myStore.slug ?? '');
  const [note, setNote] = useState(myStore.note ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = isValidSlug(slug);

  const save = async () => {
    if (!valid || saving) return;
    setSaving(true);
    setError(null);
    try {
      await saveMyStore(slug, note);
      onSaved();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {!myStore.slug ? (
        <View style={styles.hero}>
          <BakeryArt category="breads" size={96} background={colors.dough} />
          <AppText variant="body" color={colors.crustDark} center>
            יוצרים לינק אחד לחנות שלך, ושולחים אותו בקבוצת הוואטסאפ. השכנים בוחרים מאפים, יום ושעת איסוף, וההזמנות מגיעות אלייך מסודרות לפי יום.
          </AppText>
        </View>
      ) : null}

      <Input
        label="שם הלינק"
        placeholder="michal"
        value={slug}
        onChangeText={(t) => setSlug(t.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={30}
        ltrValue
      />
      <AppText variant="caption" color={valid || !slug ? colors.muted : colors.cherryDark} {...webDir('ltr')} style={styles.preview}>
        {slug ? ltr(`${storeUrlPrefix()}${slug}`) : 'אותיות באנגלית, ספרות ומקף. למשל: michal או dana-bakes'}
      </AppText>
      <Input
        label="פרטי איסוף (לא חובה)"
        placeholder="למשל: איסוף מהבית ברחוב הדקל, אחרי 16:00"
        value={note}
        onChangeText={setNote}
        maxLength={200}
        multiline
      />
      <AppText variant="caption" color={colors.muted}>
        הטקסט הזה מופיע בראש הדף. אין צורך לכתוב כתובת מלאה: אפשר לתאם בוואטסאפ אחרי ההזמנה.
      </AppText>
      {error ? (
        <AppText variant="small" color={colors.cherryDark}>
          {error.split('\n')[0]}
        </AppText>
      ) : null}
      <Button label={myStore.slug ? 'שמירה' : 'יצירת הלינק'} onPress={save} loading={saving} disabled={!valid} />
      {onCancel ? <Button label="ביטול" variant="secondary" onPress={onCancel} /> : null}
    </>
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
  hero: {
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
    backgroundColor: colors.dough,
    borderRadius: radius.xl,
  },
  urlCard: {
    gap: 4,
    padding: spacing.md,
    backgroundColor: colors.white,
    borderWidth: border.hairline,
    borderColor: colors.line,
    borderRadius: radius.xl,
    alignItems: 'center',
  },
  url: { fontSize: 20, lineHeight: 28 },
  row: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1 },
  preview: { marginTop: -spacing.xs },
  warn: { gap: spacing.sm, padding: spacing.md, backgroundColor: colors.honeyLight, borderRadius: radius.lg },
});
