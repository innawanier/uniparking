import React, { useState } from 'react';
import { TextInput, StyleSheet } from 'react-native';
import { useApp } from '../context';
import { TYPE } from '../theme';
import { AppText, Button, Screen } from '../components/UI';
import DisplayOptions from '../components/DisplayOptions';

// First launch: step 1 display preferences, step 2 name and plate number.
// No login (UNIMAS login is a Could-Have in our MVP).
export default function SetupScreen({ editing = false }) {
  const { theme, t, profile, setProfile, back } = useApp();
  const c = theme.colors;
  const [step, setStep] = useState(editing ? 2 : 1);
  const [name, setName] = useState(profile ? profile.name : '');
  const [plate, setPlate] = useState(profile ? profile.plate : '');
  const [error, setError] = useState('');

  const inputStyle = [
    styles.input,
    {
      fontSize: theme.fs(TYPE.body),
      color: c.text,
      backgroundColor: c.card,
      borderColor: c.border,
      borderWidth: theme.isContrast ? 3 : 2,
    },
  ];

  const save = () => {
    const n = name.trim();
    const p = plate.trim().toUpperCase().replace(/\s+/g, ' ');
    if (!n || !p) {
      setError(t('fillBoth'));
      return;
    }
    setProfile({ name: n, plate: p });
    if (editing) back();
  };

  if (step === 1) {
    return (
      <Screen title={t('setupStep1Title')}>
        <AppText color={c.subtext}>{t('setupStep1Hint')}</AppText>
        <DisplayOptions />
        <Button label={t('next')} icon="arrow-forward" onPress={() => setStep(2)} style={{ marginTop: 24 }} />
      </Screen>
    );
  }

  return (
    <Screen
      title={t('setupStep2Title')}
      onBack={editing ? back : () => setStep(1)}
    >
      <AppText color={c.subtext} style={{ marginBottom: 12 }}>
        {t('setupIntro')}
      </AppText>

      <AppText weight="700">{t('name')}</AppText>
      <TextInput
        value={name}
        onChangeText={(v) => {
          setName(v);
          setError('');
        }}
        placeholder={t('namePlaceholder')}
        placeholderTextColor={c.subtext}
        style={inputStyle}
        accessibilityLabel={t('name')}
        autoCapitalize="words"
        returnKeyType="next"
      />

      <AppText weight="700" style={{ marginTop: 12 }}>
        {t('plate')}
      </AppText>
      <TextInput
        value={plate}
        onChangeText={(v) => {
          setPlate(v.toUpperCase());
          setError('');
        }}
        placeholder={t('platePlaceholder')}
        placeholderTextColor={c.subtext}
        style={inputStyle}
        accessibilityLabel={t('plate')}
        autoCapitalize="characters"
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={save}
      />

      {error ? (
        <AppText weight="700" color={c.full} style={{ marginTop: 10 }} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}

      <Button
        label={editing ? t('save') : t('continue')}
        icon="checkmark"
        onPress={save}
        style={{ marginTop: 24 }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 56, borderRadius: 12, paddingHorizontal: 14, marginTop: 6 },
});
