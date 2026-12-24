import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context';
import { TYPE } from '../theme';
import { HOLD_MINUTES, WARNING_MINUTES } from '../data/lots';
import { okuText } from '../data/oku';
import { formatCountdown, formatClock, spokenMinutes } from '../utils';
import { AppText, Button, Card, Screen } from '../components/UI';

// MVP #2 and #3: countdown with auto-release, cancel, check in, check out.
export default function ReservationScreen() {
  const {
    theme, t, settings, reservation, lots, lotName, lotShort, now,
    checkIn, checkOut, cancelReservation, navigateTo, speak, goHome,
  } = useApp();
  const c = theme.colors;
  const [confirmCancel, setConfirmCancel] = useState(false);

  if (!reservation) {
    return (
      <Screen title={t('reservationTitle')} onBack={goHome}>
        <AppText>{t('noReservation')}</AppText>
        <Button label={t('goHome')} icon="list" onPress={goHome} style={{ marginTop: 16 }} />
      </Screen>
    );
  }

  const lot = lots.find((l) => l.id === reservation.lotId);
  const left = reservation.expiresAt - now;
  const checkedIn = reservation.status === 'checkedIn';
  const urgent = !checkedIn && left <= WARNING_MINUTES * 60 * 1000;

  const hearIt = () => {
    if (checkedIn) speak(t('statusCheckedIn', { lot: lotShort(lot) }));
    else speak(t('statusReserved', { lot: lotShort(lot), time: spokenMinutes(left) }));
  };

  return (
    <Screen title={t('reservationTitle')} onBack={goHome}>
      <Card>
        <AppText size={TYPE.heading} weight="700">
          {lotName(lot)}
        </AppText>
        {reservation.bayType === 'oku' ? (
          <View style={styles.row}>
            <Ionicons name="accessibility" size={theme.fs(20)} color={c.text} style={{ marginRight: 6 }} />
            <AppText weight="700">{okuText(settings.language, 'okuTag')}</AppText>
          </View>
        ) : null}
        <View style={styles.row}>
          <Ionicons name="location" size={theme.fs(20)} color={c.subtext} style={{ marginRight: 6 }} />
          <AppText color={c.subtext} style={{ flex: 1 }}>
            {lot.location[settings.language] || lot.location.en}
          </AppText>
        </View>
      </Card>

      {!checkedIn ? (
        <Card
          style={[
            styles.timerCard,
            urgent ? { backgroundColor: c.warnBg, borderColor: c.warnText, borderWidth: 3 } : null,
          ]}
        >
          <AppText weight="700" color={urgent ? c.warnText : c.text}>
            {t('timeLeft')}
          </AppText>
          <AppText
            size={TYPE.huge}
            weight="800"
            color={urgent ? c.warnText : c.text}
            accessibilityLabel={`${t('timeLeft')}: ${spokenMinutes(left)}`}
            style={{ marginVertical: 4 }}
          >
            {formatCountdown(left)}
          </AppText>
          <AppText size={TYPE.small} color={urgent ? c.warnText : c.subtext} style={{ textAlign: 'center' }}>
            {t('autoReleaseNote')}
          </AppText>
        </Card>
      ) : (
        <Card highlight>
          <View style={styles.row}>
            <Ionicons name="checkmark-circle" size={theme.fs(28)} color={c.free} style={{ marginRight: 8 }} />
            <AppText weight="700" style={{ flex: 1 }}>
              {t('checkedInMsg', { lot: lotShort(lot) })}
            </AppText>
          </View>
          {reservation.checkedInAt ? (
            <AppText color={c.subtext} style={{ marginTop: 6 }}>
              {t('checkedInAt', { time: formatClock(reservation.checkedInAt) })}
            </AppText>
          ) : null}
        </Card>
      )}

      {!checkedIn ? (
        <>
          <Button label={t('checkIn')} icon="log-in" onPress={checkIn} style={{ marginTop: 8 }} />
          <Button label={t('navigate')} icon="navigate" variant="secondary" onPress={() => navigateTo(lot)} />
        </>
      ) : (
        <Button label={t('checkOut')} icon="log-out" onPress={() => { checkOut(); goHome(); }} style={{ marginTop: 8 }} />
      )}

      <Button label={t('hearConfirmation')} icon="volume-high" variant="secondary" onPress={hearIt} />

      {!checkedIn && !confirmCancel ? (
        <Button
          label={t('cancel')}
          icon="close-circle"
          variant="danger"
          onPress={() => setConfirmCancel(true)}
          style={{ marginTop: 20 }}
        />
      ) : null}

      {!checkedIn && confirmCancel ? (
        <Card style={{ marginTop: 20 }}>
          <AppText size={TYPE.heading} weight="700">
            {t('confirmCancelTitle')}
          </AppText>
          <Button
            label={t('yesCancel')}
            icon="close-circle"
            variant="danger"
            onPress={() => {
              setConfirmCancel(false);
              cancelReservation();
              goHome();
            }}
            style={{ marginTop: 10 }}
          />
          <Button label={t('keep')} variant="secondary" onPress={() => setConfirmCancel(false)} />
        </Card>
      ) : null}

      <AppText size={TYPE.small} color={c.subtext} style={{ marginTop: 16, textAlign: 'center' }}>
        {`${HOLD_MINUTES} min hold · ${formatClock(reservation.reservedAt)}`}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  timerCard: { alignItems: 'center', paddingVertical: 20 },
});
