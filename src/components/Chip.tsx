import { Pressable, StyleSheet } from 'react-native';

import { border, colors, radius } from '@/theme';
import { AppText } from './AppText';

export type ChipProps = {
  label: string;
  selected?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
};

/** Pill-shaped filter / choice chip. */
export function Chip({ label, selected, disabled, onPress, accessibilityLabel }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      hitSlop={{ top: 6, bottom: 6 }}
      style={({ pressed }) => [
        styles.base,
        selected ? styles.selected : styles.default,
        pressed ? { opacity: 0.85 } : null,
        disabled ? styles.disabled : null,
      ]}
    >
      <AppText variant="label" color={selected ? colors.white : colors.ink}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: border.hairline,
  },
  default: { backgroundColor: colors.white, borderColor: colors.line },
  selected: { backgroundColor: colors.cherry, borderColor: colors.cherry },
  disabled: { opacity: 0.35 },
});
