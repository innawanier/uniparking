import React, { useState } from 'react';
import { useApp } from '../context';
import { TYPE } from '../theme';
import { AppText, Button, Card, Heading, Screen } from '../components/UI';
import DisplayOptions from '../components/DisplayOptions';

// MVP: display settings (text size, light/dark, high contrast, language).
export default function SettingsScreen() {
  const { theme, t, profile, back, go, resetAll, resetLots } = useApp();
  const c = theme.colors;
  const [confirm, setConfirm] = useState(null); // 'phone' | 'lots' | null

  return (
    <Screen title={t('settingsTitle')} onBack={back}>
      <DisplayOptions />

      <Heading>{t('yourDetails')}</Heading>
      <Card>
        <AppText weight="700">{profile.name}</AppText>
        <AppText color={c.subtext}>{profile.plate}</AppText>
      </Card>
      <Button label={t('editDetails')} icon="create" variant="secondary" onPress={() => go('editProfile')} />

      <Heading>{t('testing')}</Heading>

      <AppText size={TYPE.small} color={c.subtext}>
        {t('resetDemoDesc')}
      </AppText>
      {confirm === 'phone' ? (
        <Card>
          <AppText size={TYPE.heading} weight="700">
            {t('resetConfirm')}
          </AppText>
          <Button label={t('yesReset')} icon="refresh" variant="danger" onPress={resetAll} style={{ marginTop: 10 }} />
          <Button label={t('no')} variant="secondary" onPress={() => setConfirm(null)} />
        </Card>
      ) : (
        <Button label={t('resetDemo')} icon="person-remove" variant="danger" onPress={() => setConfirm('phone')} />
      )}

      <AppText size={TYPE.small} color={c.subtext} style={{ marginTop: 16 }}>
        {t('resetLotsDesc')}
      </AppText>
      {confirm === 'lots' ? (
        <Card>
          <AppText size={TYPE.heading} weight="700">
            {t('resetLotsConfirm')}
          </AppText>
          <Button
            label={t('yesReset')}
            icon="refresh"
            variant="danger"
            onPress={async () => {
              setConfirm(null);
              await resetLots();
            }}
            style={{ marginTop: 10 }}
          />
          <Button label={t('no')} variant="secondary" onPress={() => setConfirm(null)} />
        </Card>
      ) : (
        <Button label={t('resetLots')} icon="refresh" variant="danger" onPress={() => setConfirm('lots')} />
      )}
    </Screen>
  );
}
