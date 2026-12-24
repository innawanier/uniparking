import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context';
import { TYPE } from '../theme';
import { freeSpaces, HOLD_MINUTES } from '../data/lots';
import { hasOku, freeOku, okuStatus, okuText } from '../data/oku';
import { AppText, Button, Card, Screen } from '../components/UI';

// Lot details: location (Task 3 fix), status, OKU bays, Reserve (with confirmation) and Navigate.
export default function LotDetailScreen({ lotId }) {
  const { theme, t, settings, lots, lotName, reservation, reserveLot, navigateTo, back, go } = useApp();
  const c = theme.colors;
  const lang = settings.language;
  const [confirming, setConfirming] = useState(null); // null | 'regular' | 'oku'
  const lot = lots.find((l) => l.id === lotId);

  if (!lot) {
    return <Screen onBack={back} />;
  }

  const free = freeSpaces(lot);
  const hasSpace = free > 0;
  const withOku = hasOku(lot);
  const okuFree = withOku && freeOku(lot) > 0;
  const mine = reservation && reservation.lotId === lot.id;
  const other = reservation && !mine;
  const canBook = !mine && !other;
  const statusText = hasSpace
    ? `${t('nonOccupied')} – ${free === 1 ? t('oneSpaceLeft') : t('spacesLeft', { n: free })}`
    : t('occupied');

  // In accessible-bay mode, the OKU button comes first.
  const okuFirst = !!settings.accessibleMode;

  const regularButton =
    canBook && hasSpace && !confirming ? (
      <Button
        key="regular"
        label={withOku ? okuText(lang, 'reserveRegular') : t('reserve')}
        icon="bookmark"
        variant={okuFirst && okuFree ? 'secondary' : 'primary'}
        onPress={() => setConfirming('regular')}
      />
    ) : null;

  const okuButton =
    canBook && okuFree && !confirming ? (
      <Button
        key="oku"
        label={okuText(lang, 'reserveOku')}
        icon="accessibility"
        variant={okuFirst || !hasSpace ? 'primary' : 'secondary'}
        onPress={() => setConfirming('oku')}
      />
    ) : null;

  return (
    <Screen title={lotName(lot)} onBack={back}>
      <Card>
        <InfoRow icon="location" label={t('location')} value={lot.location[lang] || lot.location.en} />
        <InfoRow icon="car" label={t('totalSpaces')} value={String(lot.capacity)} />
        <View style={styles.infoRow}>
          <Ionicons
            name={hasSpace ? 'checkmark-circle' : 'close-circle'}
            size={theme.fs(24)}
            color={hasSpace ? c.free : c.full}
            style={styles.icon}
          />
          <View style={{ flex: 1 }}>
            <AppText size={TYPE.small} color={c.subtext}>
              {t('status')}
            </AppText>
            <AppText weight="700" color={hasSpace ? c.free : c.full}>
              {statusText}
            </AppText>
          </View>
        </View>

        {withOku ? (
          <View style={styles.infoRow}>
            <Ionicons name="accessibility" size={theme.fs(24)} color={okuFree ? c.free : c.full} style={styles.icon} />
            <View style={{ flex: 1 }}>
              <AppText size={TYPE.small} color={c.subtext}>
                {okuText(lang, 'okuTag')}
              </AppText>
              <AppText weight="700" color={okuFree ? c.free : c.full}>
                {okuStatus(lang, lot)}
              </AppText>
            </View>
          </View>
        ) : null}
      </Card>

      {mine ? (
        <>
          <AppText weight="700" style={{ marginTop: 12 }}>
            {t('reservedHere')}
          </AppText>
          <Button label={t('viewReservation')} icon="time" onPress={() => go('reservation')} />
        </>
      ) : null}

      {other ? (
        <AppText weight="700" color={c.full} style={{ marginTop: 12 }}>
          {t('alreadyReserved')}
        </AppText>
      ) : null}

      {canBook && !hasSpace && !okuFree ? (
        <AppText weight="700" color={c.full} style={{ marginTop: 12 }}>
          {t('lotFull')}
        </AppText>
      ) : null}

      {/* Reserve buttons (each asks for confirmation first – Error Prevention) */}
      {canBook && !confirming ? (
        <View style={{ marginTop: 6 }}>{okuFirst ? [okuButton, regularButton] : [regularButton, okuButton]}</View>
      ) : null}

      {withOku && canBook && okuFree && !confirming ? (
        <AppText size={TYPE.small} color={c.subtext}>
          {okuText(lang, 'okuNote')}
        </AppText>
      ) : null}

      {confirming && !reservation ? (
        <Card highlight style={{ marginTop: 12 }}>
          <AppText size={TYPE.heading} weight="700">
            {confirming === 'oku' ? okuText(lang, 'confirmOku') : t('confirmReserveTitle')}
          </AppText>
          <AppText style={{ marginTop: 4 }}>{t('confirmReserveBody', { min: HOLD_MINUTES })}</AppText>
          <Button
            label={t('yesReserve')}
            icon="checkmark"
            onPress={async () => {
              const type = confirming;
              const ok = await reserveLot(lot.id, type);
              if (!ok) setConfirming(null);
            }}
            style={{ marginTop: 10 }}
          />
          <Button label={t('no')} variant="secondary" onPress={() => setConfirming(null)} />
        </Card>
      ) : null}

      <Button label={t('navigate')} icon="navigate" variant="secondary" onPress={() => navigateTo(lot)} style={{ marginTop: 6 }} />
    </Screen>
  );
}

function InfoRow({ icon, label, value }) {
  const { theme } = useApp();
  const c = theme.colors;
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={theme.fs(24)} color={c.text} style={styles.icon} />
      <View style={{ flex: 1 }}>
        <AppText size={TYPE.small} color={c.subtext}>
          {label}
        </AppText>
        <AppText weight="600">{value}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', marginVertical: 6 },
  icon: { marginRight: 10, marginTop: 2 },
});
