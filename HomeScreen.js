import React, { useState } from 'react';
import { View, TouchableOpacity, TextInput, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context';
import { TYPE } from '../theme';
import { freeSpaces } from '../data/lots';
import { hasOku, freeOku, okuStatus, okuText } from '../data/oku';
import { formatCountdown } from '../utils';
import { AppText, Button, Card, Heading, Screen } from '../components/UI';

// MVP #1: lot status board – list of campus car parks with "Occupied" / "Non-occupied – X spaces left".
export default function HomeScreen() {
  const { theme, t, settings, updateSettings, profile, lots, reservation, go } = useApp();
  const c = theme.colors;
  const L = SEARCH_LABELS[settings.language] || SEARCH_LABELS.en;
  const [query, setQuery] = useState('');
  const [onlyFree, setOnlyFree] = useState(false);
  const accessibleMode = !!settings.accessibleMode;

  // Accessible-bay mode (MVP #4): only car parks with OKU bays; "has space" means a free OKU bay.
  const shown = lots.filter(
    (lot) =>
      matchesSearch(lot, query) &&
      (!accessibleMode || hasOku(lot)) &&
      (!onlyFree || (accessibleMode ? freeOku(lot) > 0 : freeSpaces(lot) > 0))
  );

  return (
    <Screen>
      <AppText size={TYPE.title} weight="800" accessibilityRole="header">
        UNIParking
      </AppText>
      <AppText color={c.subtext}>
        {t('hello', { name: profile.name })} · {t('plateLabel', { plate: profile.plate })}
      </AppText>

      {/* Voice and Display are always visible on Home (Task 3 fix: settings were hard to find) */}
      <View style={styles.row}>
        <Button label={t('voice')} icon="mic" onPress={() => go('voice')} style={styles.half} />
        <Button label={t('display')} icon="settings" variant="secondary" onPress={() => go('settings')} style={styles.half} />
      </View>

      {reservation ? <ReservationSummary /> : null}

      <Heading>{t('homeTitle')}</Heading>
      <DataModeBadge />
      <AppText size={TYPE.small} color={c.subtext} style={{ marginBottom: 6 }}>
        {t('homeHint')}
      </AppText>

      <SearchBar query={query} setQuery={setQuery} />
      <TouchableOpacity
        onPress={() => setOnlyFree(!onlyFree)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: onlyFree }}
        accessibilityLabel={L.onlyFree}
        style={[
          styles.filter,
          {
            backgroundColor: onlyFree ? c.primary : c.card,
            borderColor: onlyFree ? c.primary : c.border,
            borderWidth: theme.isContrast ? 3 : 2,
          },
        ]}
      >
        <Ionicons
          name={onlyFree ? 'checkbox' : 'square-outline'}
          size={theme.fs(22)}
          color={onlyFree ? c.primaryText : c.text}
          style={{ marginRight: 8 }}
        />
        <AppText weight="600" color={onlyFree ? c.primaryText : c.text} style={{ flex: 1 }}>
          {L.onlyFree}
        </AppText>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => updateSettings({ accessibleMode: !accessibleMode })}
        accessibilityRole="switch"
        accessibilityState={{ checked: accessibleMode }}
        accessibilityLabel={okuText(settings.language, 'mode')}
        style={[
          styles.filter,
          {
            backgroundColor: accessibleMode ? c.primary : c.card,
            borderColor: accessibleMode ? c.primary : c.border,
            borderWidth: theme.isContrast ? 3 : 2,
          },
        ]}
      >
        <Ionicons
          name="accessibility"
          size={theme.fs(22)}
          color={accessibleMode ? c.primaryText : c.text}
          style={{ marginRight: 8 }}
        />
        <View style={{ flex: 1 }}>
          <AppText weight="700" color={accessibleMode ? c.primaryText : c.text}>
            {`${okuText(settings.language, 'mode')}: ${accessibleMode ? t('on') : t('off')}`}
          </AppText>
          <AppText size={TYPE.small} color={accessibleMode ? c.primaryText : c.subtext}>
            {okuText(settings.language, 'modeDesc')}
          </AppText>
        </View>
      </TouchableOpacity>

      <AppText size={TYPE.small} weight="700" color={c.subtext} style={{ marginTop: 6 }} accessibilityLiveRegion="polite">
        {L.showing(shown.length, lots.length)}
      </AppText>

      {shown.map((lot) => (
        <LotRow key={lot.id} lot={lot} />
      ))}

      {shown.length === 0 ? (
        <Card>
          <AppText weight="700">{accessibleMode ? okuText(settings.language, 'noOkuLots') : L.noMatch}</AppText>
          <Button
            label={L.clear}
            icon="close-circle"
            variant="secondary"
            onPress={() => {
              setQuery('');
              setOnlyFree(false);
            }}
            style={{ marginTop: 8 }}
          />
        </Card>
      ) : null}
    </Screen>
  );
}

// Search box: matches car park name, location and keywords (English or Malay).
function SearchBar({ query, setQuery }) {
  const { theme, settings } = useApp();
  const c = theme.colors;
  const L = SEARCH_LABELS[settings.language] || SEARCH_LABELS.en;
  return (
    <View
      style={[
        styles.search,
        { backgroundColor: c.card, borderColor: c.border, borderWidth: theme.isContrast ? 3 : 2 },
      ]}
    >
      <Ionicons name="search" size={theme.fs(22)} color={c.subtext} style={{ marginRight: 8 }} />
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={L.placeholder}
        placeholderTextColor={c.subtext}
        accessibilityLabel={L.placeholder}
        returnKeyType="search"
        autoCorrect={false}
        style={{ flex: 1, minHeight: 52, fontSize: theme.fs(TYPE.body), color: c.text }}
      />
      {query ? (
        <TouchableOpacity
          onPress={() => setQuery('')}
          accessibilityRole="button"
          accessibilityLabel={L.clear}
          style={styles.clearBtn}
        >
          <Ionicons name="close-circle" size={theme.fs(24)} color={c.subtext} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const SEARCH_LABELS = {
  en: {
    placeholder: 'Search car park or faculty',
    onlyFree: 'Only show car parks with space',
    showing: (n, total) => `Showing ${n} of ${total} car parks`,
    noMatch: 'No car parks match your search.',
    clear: 'Clear search',
  },
  ms: {
    placeholder: 'Cari tempat letak kereta atau fakulti',
    onlyFree: 'Tunjuk yang ada ruang sahaja',
    showing: (n, total) => `Menunjukkan ${n} daripada ${total} tempat letak kereta`,
    noMatch: 'Tiada tempat letak kereta yang sepadan.',
    clear: 'Kosongkan carian',
  },
};

// True if every word typed appears in the car park's names, location or keywords.
function matchesSearch(lot, query) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const haystack = [
    lot.name.en, lot.name.ms, lot.shortName.en, lot.shortName.ms,
    lot.location.en, lot.location.ms, ...(lot.keywords || []),
  ]
    .join(' ')
    .toLowerCase();
  return words.every((w) => haystack.includes(w));
}

// Shows whether the counts are live (shared), demo (this phone) or offline.
function DataModeBadge() {
  const { theme, t, dataMode } = useApp();
  const c = theme.colors;
  const info = {
    live: { icon: 'radio', text: t('liveMode'), color: c.free },
    demo: { icon: 'phone-portrait', text: t('demoMode'), color: c.subtext },
    offline: { icon: 'cloud-offline', text: t('offlineMode'), color: c.full },
  }[dataMode] || { icon: 'phone-portrait', text: t('demoMode'), color: c.subtext };
  return (
    <View style={[styles.statusRow, { marginTop: 0, marginBottom: 4 }]}>
      <Ionicons name={info.icon} size={theme.fs(18)} color={info.color} style={{ marginRight: 6 }} />
      <AppText size={TYPE.small} weight="700" color={info.color} style={{ flex: 1 }}>
        {info.text}
      </AppText>
    </View>
  );
}

function LotRow({ lot }) {
  const { theme, t, settings, go, lotName, reservation } = useApp();
  const c = theme.colors;
  const free = freeSpaces(lot);
  const hasSpace = free > 0;
  const statusText = hasSpace
    ? `${t('nonOccupied')} – ${free === 1 ? t('oneSpaceLeft') : t('spacesLeft', { n: free })}`
    : t('occupied');
  const mine = reservation && reservation.lotId === lot.id;

  return (
    <TouchableOpacity
      onPress={() => go('lot', { lotId: lot.id })}
      accessibilityRole="button"
      accessibilityLabel={`${lotName(lot)}. ${statusText}`}
      activeOpacity={0.7}
    >
      <Card highlight={mine}>
        <View style={styles.lotTop}>
          <AppText weight="700" style={{ flex: 1 }}>
            {lotName(lot)}
          </AppText>
          <Ionicons name="chevron-forward" size={theme.fs(22)} color={c.subtext} />
        </View>
        <View style={styles.statusRow}>
          {/* icon + words, so status never depends on colour alone */}
          <Ionicons
            name={hasSpace ? 'checkmark-circle' : 'close-circle'}
            size={theme.fs(22)}
            color={hasSpace ? c.free : c.full}
            style={{ marginRight: 6 }}
          />
          <AppText weight="700" color={hasSpace ? c.free : c.full} style={{ flex: 1 }}>
            {statusText}
          </AppText>
        </View>
        {hasOku(lot) ? (
          <View style={styles.statusRow}>
            <Ionicons
              name="accessibility"
              size={theme.fs(22)}
              color={freeOku(lot) > 0 ? c.free : c.full}
              style={{ marginRight: 6 }}
            />
            <AppText weight="700" color={freeOku(lot) > 0 ? c.free : c.full} style={{ flex: 1 }}>
              {okuStatus(settings.language, lot)}
            </AppText>
          </View>
        ) : null}
      </Card>
    </TouchableOpacity>
  );
}

function ReservationSummary() {
  const { theme, t, reservation, lots, lotName, now, go } = useApp();
  const c = theme.colors;
  const lot = lots.find((l) => l.id === reservation.lotId);
  const left = reservation.expiresAt - now;

  return (
    <Card highlight style={{ marginTop: 12 }}>
      <AppText size={TYPE.small} weight="700" color={c.subtext}>
        {t('yourReservation')}
      </AppText>
      <AppText weight="700">{lotName(lot)}</AppText>
      <AppText weight="700" color={reservation.status === 'checkedIn' ? c.free : c.text} style={{ marginTop: 4 }}>
        {reservation.status === 'checkedIn'
          ? t('checkedInStatus')
          : t('timeLeftShort', { time: formatCountdown(left) })}
      </AppText>
      <Button label={t('viewReservation')} icon="time" onPress={() => go('reservation')} style={{ marginTop: 8 }} />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 12, marginHorizontal: -4 },
  half: { flexGrow: 1, flexBasis: 140, marginHorizontal: 4 },
  lotTop: { flexDirection: 'row', alignItems: 'center' },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  search: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, paddingLeft: 12, marginTop: 4 },
  clearBtn: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  filter: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderRadius: 12,
    paddingHorizontal: 12,
    marginTop: 8,
  },
});
