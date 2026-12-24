import React, { useEffect, useState } from 'react';
import { View, TouchableOpacity, Switch, Text, StyleSheet } from 'react-native';
import Slider from '@react-native-community/slider';
import { useApp } from '../context';
import { TYPE, MIN_SCALE, MAX_SCALE } from '../theme';
import { AppText, Card, Heading, Segmented } from './UI';

// Text size slider, light/dark, high contrast and language.
// Used in first-launch setup and in Display settings.
// Task 3 fixes: text size slider (P3) with any size in between (P1), live preview,
// A- / A+ buttons for people who find dragging hard, settings visible from Home.

const STEP = 0.05;
const clampScale = (v) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, Math.round(v / STEP) * STEP));

const LABELS = {
  en: { size: 'Text size', smaller: 'Smaller text', larger: 'Larger text', drag: 'Drag the slider or tap A− / A+.' },
  ms: { size: 'Saiz teks', smaller: 'Teks lebih kecil', larger: 'Teks lebih besar', drag: 'Seret gelangsar atau tekan A− / A+.' },
};

export default function DisplayOptions() {
  const { theme, t, settings, updateSettings } = useApp();
  const c = theme.colors;
  const L = LABELS[settings.language] || LABELS.en;

  // Local value so the preview moves smoothly while dragging;
  // the app-wide setting is saved when the finger lifts.
  const [scale, setScale] = useState(settings.textScale || 1);
  useEffect(() => setScale(settings.textScale || 1), [settings.textScale]);

  const commit = (v) => {
    const next = clampScale(v);
    setScale(next);
    updateSettings({ textScale: next });
  };

  const percent = `${Math.round(scale * 100)}%`;
  const previewSize = Math.round(TYPE.body * scale);

  return (
    <View>
      <Heading>{`${L.size}: ${percent}`}</Heading>

      <View style={styles.sliderRow}>
        <StepButton label="A−" small onPress={() => commit(scale - STEP * 2)} accessibilityLabel={L.smaller} />
        <Slider
          style={styles.slider}
          minimumValue={MIN_SCALE}
          maximumValue={MAX_SCALE}
          step={STEP}
          value={scale}
          onValueChange={(v) => setScale(v)}
          onSlidingComplete={commit}
          minimumTrackTintColor={c.primary}
          maximumTrackTintColor={c.border}
          thumbTintColor={c.primary}
          accessibilityLabel={`${L.size} ${percent}`}
        />
        <StepButton label="A+" onPress={() => commit(scale + STEP * 2)} accessibilityLabel={L.larger} />
      </View>
      <AppText size={TYPE.small} color={c.subtext}>
        {L.drag}
      </AppText>

      {/* Live preview: shows the size while dragging, before it is applied */}
      <Card highlight style={{ marginTop: 10 }}>
        <Text
          style={{
            fontSize: previewSize,
            lineHeight: Math.round(previewSize * 1.35),
            color: c.text,
            fontWeight: theme.isContrast ? '600' : '400',
          }}
        >
          {t('preview')}
        </Text>
      </Card>

      <Heading>{t('highContrast')}</Heading>
      <TouchableOpacity
        onPress={() => updateSettings({ highContrast: !settings.highContrast })}
        accessibilityRole="switch"
        accessibilityState={{ checked: settings.highContrast }}
        accessibilityLabel={t('highContrast')}
        activeOpacity={0.7}
      >
        <Card style={styles.switchRow}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <AppText weight="700">{settings.highContrast ? t('on') : t('off')}</AppText>
            <AppText size={TYPE.small} color={c.subtext}>
              {t('highContrastDesc')}
            </AppText>
          </View>
          <Switch
            value={settings.highContrast}
            onValueChange={(v) => updateSettings({ highContrast: v })}
            trackColor={{ false: c.border, true: c.primary }}
            thumbColor={settings.highContrast ? c.primaryText : '#FFFFFF'}
            style={{ transform: [{ scale: 1.3 }] }}
            accessibilityLabel={t('highContrast')}
          />
        </Card>
      </TouchableOpacity>

      {!settings.highContrast ? (
        <>
          <Heading>{t('modeTitle')}</Heading>
          <Segmented
            value={settings.mode}
            onChange={(v) => updateSettings({ mode: v })}
            options={[
              { value: 'light', label: t('light') },
              { value: 'dark', label: t('dark') },
            ]}
          />
        </>
      ) : null}

      <Heading>{t('language')}</Heading>
      <Segmented
        value={settings.language}
        onChange={(v) => updateSettings({ language: v })}
        options={[
          { value: 'en', label: 'English' },
          { value: 'ms', label: 'Bahasa Melayu' },
        ]}
      />
    </View>
  );
}

// Big square button for one step smaller / larger.
function StepButton({ label, onPress, small, accessibilityLabel }) {
  const { theme } = useApp();
  const c = theme.colors;
  return (
    <TouchableOpacity
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.step,
        { backgroundColor: c.card, borderColor: c.border, borderWidth: theme.isContrast ? 3 : 2 },
      ]}
    >
      <Text style={{ color: c.text, fontWeight: '800', fontSize: small ? 16 : 22 }}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  switchRow: { flexDirection: 'row', alignItems: 'center' },
  sliderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  slider: { flex: 1, height: 48, marginHorizontal: 8 },
  step: { width: 56, height: 56, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
