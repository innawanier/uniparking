import React from 'react';
import { Text, TouchableOpacity, View, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context';
import { TYPE } from '../theme';

// Text that follows the chosen text size, colours and high-contrast mode.
export function AppText({ size = TYPE.body, weight = '400', color, style, children, ...rest }) {
  const { theme } = useApp();
  const fontSize = theme.fs(size);
  const fontWeight = theme.isContrast && (weight === '400' || weight === 'normal') ? '600' : weight;
  return (
    <Text
      style={[{ fontSize, lineHeight: Math.round(fontSize * 1.35), color: color || theme.colors.text, fontWeight }, style]}
      {...rest}
    >
      {children}
    </Text>
  );
}

// Large button (at least 56px tall) with an optional icon.
export function Button({ label, onPress, variant = 'primary', icon, disabled, style, accessibilityHint }) {
  const { theme } = useApp();
  const c = theme.colors;
  const variants = {
    primary: { bg: c.primary, fg: c.primaryText, border: c.primary },
    secondary: { bg: c.card, fg: c.text, border: c.border },
    danger: { bg: c.card, fg: c.full, border: c.full },
  };
  const v = variants[variant] || variants.primary;
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
      style={[
        styles.button,
        {
          backgroundColor: v.bg,
          borderColor: v.border,
          borderWidth: theme.isContrast ? 3 : 2,
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={theme.fs(22)} color={v.fg} style={styles.buttonIcon} /> : null}
      <AppText weight="700" color={v.fg} style={styles.buttonText}>
        {label}
      </AppText>
    </TouchableOpacity>
  );
}

export function Card({ children, style, highlight }) {
  const { theme } = useApp();
  const c = theme.colors;
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: highlight ? c.highlight : c.card,
          borderColor: highlight ? c.primary : c.border,
          borderWidth: theme.isContrast || highlight ? 2 : 1,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

// Screen wrapper: scrollable, with an optional back button and title.
export function Screen({ title, onBack, children }) {
  const { theme, t } = useApp();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.bg }}
      contentContainerStyle={styles.screen}
      keyboardShouldPersistTaps="handled"
    >
      {onBack ? (
        <TouchableOpacity
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel={t('back')}
          style={styles.back}
        >
          <Ionicons name="arrow-back" size={theme.fs(24)} color={theme.colors.text} />
          <AppText weight="600" style={{ marginLeft: 6 }}>
            {t('back')}
          </AppText>
        </TouchableOpacity>
      ) : null}
      {title ? (
        <AppText size={TYPE.title} weight="800" accessibilityRole="header" style={styles.title}>
          {title}
        </AppText>
      ) : null}
      {children}
    </ScrollView>
  );
}

// Row of options where one is selected (e.g. text size, language).
export function Segmented({ options, value, onChange }) {
  const { theme } = useApp();
  const c = theme.colors;
  return (
    <View style={styles.segmented}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <TouchableOpacity
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={o.label}
            style={[
              styles.segment,
              {
                backgroundColor: selected ? c.primary : c.card,
                borderColor: selected ? c.primary : c.border,
                borderWidth: theme.isContrast ? 3 : 2,
              },
            ]}
          >
            {selected ? (
              <Ionicons name="checkmark" size={theme.fs(18)} color={c.primaryText} style={{ marginRight: 4 }} />
            ) : null}
            <AppText weight={selected ? '700' : '500'} color={selected ? c.primaryText : c.text}>
              {o.label}
            </AppText>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// Section heading.
export function Heading({ children, style }) {
  return (
    <AppText size={TYPE.heading} weight="700" accessibilityRole="header" style={[{ marginTop: 20, marginBottom: 8 }, style]}>
      {children}
    </AppText>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 16, paddingBottom: 48 },
  title: { marginBottom: 12 },
  back: { flexDirection: 'row', alignItems: 'center', minHeight: 48, marginBottom: 4, alignSelf: 'flex-start' },
  button: {
    minHeight: 56,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 6,
  },
  buttonIcon: { marginRight: 8 },
  buttonText: { textAlign: 'center', flexShrink: 1 },
  card: { borderRadius: 14, padding: 16, marginVertical: 6 },
  segmented: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  segment: {
    minHeight: 52,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    margin: 4,
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
