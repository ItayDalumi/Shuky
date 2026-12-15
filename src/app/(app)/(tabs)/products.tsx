import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';

import { AppText, Button, EmptyState, FeedList, Screen, type FeedSection } from '@/components';
import { useAppStore } from '@/store/AppStore';
import { colors, spacing } from '@/theme';

/** מוצרים: the baker's own items (what the store page shows). */
export default function ProductsScreen() {
  const { myListings } = useAppStore();

  const sections = useMemo<FeedSection[]>(
    () => [
      { key: 'ready', title: 'מוכן עכשיו', listings: myListings.filter((l) => l.availability !== 'preorder') },
      { key: 'preorder', title: 'בהזמנה מראש', listings: myListings.filter((l) => l.availability === 'preorder') },
    ],
    [myListings],
  );

  return (
    <Screen edges={['top']}>
      <FeedList
        header={
          <>
            <AppText variant="heading" accessibilityRole="header">
              המוצרים שלי
            </AppText>
            <AppText variant="small" color={colors.muted} style={styles.hint}>
              מה שמופיע כאן מוצג בדף ההזמנות שלך. לחיצה על מאפה פותחת עריכה ומחיקה.
            </AppText>
            {myListings.length > 0 ? (
              <Button label="מאפה חדש" variant="secondary" icon={<Plus size={20} color={colors.cherry} />} onPress={() => router.push('/listing/new')} />
            ) : null}
          </>
        }
        sections={sections}
        empty={
          <EmptyState
            icon={Plus}
            art="breads"
            title="עוד אין מאפים בחנות"
            message="מוסיפים מאפה, ואז שולחים את הלינק לשכנים"
            action={<Button label="מאפה חדש" onPress={() => router.push('/listing/new')} />}
          />
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: { marginTop: -spacing.xs },
});
