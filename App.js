import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, StatusBar, Platform, Linking, TouchableOpacity, StyleSheet, SafeAreaView } from 'react-native';
import * as Speech from 'expo-speech';
import { Ionicons } from '@expo/vector-icons';

import { AppContext } from './src/context';
import { DEFAULT_SETTINGS, getTheme } from './src/theme';
import { translate, speechLang } from './src/i18n';
import { INITIAL_LOTS, HOLD_MINUTES, WARNING_MINUTES, freeSpaces, mapsUrl } from './src/data/lots';
import { getStore, getDeviceId } from './src/data/store';
import { freeOku, okuText } from './src/data/oku';
import { loadState, saveState, clearState } from './src/storage';
import { AppText } from './src/components/UI';

import SetupScreen from './src/screens/SetupScreen';
import HomeScreen from './src/screens/HomeScreen';
import LotDetailScreen from './src/screens/LotDetailScreen';
import ReservationScreen from './src/screens/ReservationScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import VoiceScreen from './src/screens/VoiceScreen';

const SWEEP_EVERY_MS = 60 * 1000;

export default function App() {
  const store = useMemo(() => getStore(), []);
  const deviceIdRef = useRef(null);
  const releasingRef = useRef(false);
  const warnedRef = useRef(null);
  const lastSweepRef = useRef(0);

  const [loaded, setLoaded] = useState(false);
  const [profile, setProfile] = useState(null); // saved on this phone: { name, plate }
  const [settings, setSettings] = useState(DEFAULT_SETTINGS); // saved on this phone
  const [lots, setLots] = useState(() => INITIAL_LOTS.map((l) => ({ ...l }))); // from the store (shared in live mode)
  const [reservation, setReservation] = useState(null); // from the store
  const [dataMode, setDataMode] = useState(store.mode); // 'live' | 'demo' | 'offline'
  const [stack, setStack] = useState([{ name: 'home' }]);
  const [now, setNow] = useState(Date.now());
  const [notice, setNotice] = useState(null);

  const theme = useMemo(() => getTheme(settings), [settings]);
  const t = useCallback((key, params) => translate(settings.language, key, params), [settings.language]);
  const lotName = useCallback((lot) => (lot ? lot.name[settings.language] || lot.name.en : ''), [settings.language]);
  const lotShort = useCallback((lot) => (lot ? lot.shortName[settings.language] || lot.shortName.en : ''), [settings.language]);

  // ---- Speech and messages ----
  const speak = useCallback(
    (text) => {
      try {
        Speech.stop();
        Speech.speak(text, { language: speechLang(settings.language), rate: 0.95 });
      } catch (e) {
        // speech not available
      }
    },
    [settings.language]
  );

  const showNotice = useCallback(
    (text, kind = 'info', speakIt = false) => {
      setNotice({ text, kind, id: Date.now() });
      if (speakIt) speak(text);
    },
    [speak]
  );

  useEffect(() => {
    if (!notice || notice.kind !== 'info') return undefined;
    const id = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(id);
  }, [notice]);

  // ---- Start up: load this phone's details, connect to the store ----
  useEffect(() => {
    let unsubLots = () => {};
    let unsubRes = () => {};
    let cancelled = false;

    (async () => {
      const saved = await loadState();
      if (saved) {
        if (saved.profile) setProfile(saved.profile);
        if (saved.settings) setSettings({ ...DEFAULT_SETTINGS, ...saved.settings });
      }
      deviceIdRef.current = await getDeviceId();

      try {
        await store.init();
      } catch (e) {
        if (store.mode === 'live') setDataMode('offline');
      }
      if (cancelled) return;

      const onError = () => setDataMode('offline');
      unsubLots = store.subscribeLots((next) => {
        setLots(next);
        if (store.mode === 'live') setDataMode('live');
      }, onError);
      unsubRes = store.subscribeReservation(deviceIdRef.current, (r) => setReservation(r), onError);
      lastSweepRef.current = Date.now();
      setLoaded(true);
    })();

    return () => {
      cancelled = true;
      unsubLots();
      unsubRes();
    };
  }, [store]);

  useEffect(() => {
    if (loaded) saveState({ profile, settings });
  }, [loaded, profile, settings]);

  // ---- Clock tick ----
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // ---- Every second: reminder, auto-release, and clearing other phones' expired holds ----
  useEffect(() => {
    if (!loaded) return;

    if (now - lastSweepRef.current > SWEEP_EVERY_MS) {
      lastSweepRef.current = now;
      store.sweepExpired().catch(() => {});
    }

    if (!reservation || reservation.status !== 'reserved') return;
    const lot = lots.find((l) => l.id === reservation.lotId);
    const left = reservation.expiresAt - now;

    if (left <= 0 && !releasingRef.current) {
      releasingRef.current = true;
      store
        .releaseIfExpired(deviceIdRef.current)
        .then((released) => {
          if (released) showNotice(t('expiredMsg', { lot: lotShort(lot) }), 'warn', true);
        })
        .catch(() => {})
        .finally(() => {
          releasingRef.current = false;
        });
    } else if (left > 0 && left <= WARNING_MINUTES * 60 * 1000 && !reservation.warned && warnedRef.current !== reservation.reservedAt) {
      warnedRef.current = reservation.reservedAt;
      store.update(deviceIdRef.current, { warned: true }).catch(() => {});
      showNotice(t('warningMsg', { min: WARNING_MINUTES, lot: lotShort(lot) }), 'warn', true);
    }
  }, [now]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Navigation ----
  const go = useCallback((name, params = {}) => setStack((s) => [...s, { name, params }]), []);
  const back = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);
  const goHome = useCallback(() => setStack([{ name: 'home' }]), []);

  // ---- Actions ----
  const networkError = useCallback(() => showNotice(t('networkError'), 'warn', true), [showNotice, t]);

  // bayType: 'regular' (default) or 'oku' (accessible bay)
  const reserveLot = useCallback(
    async (lotId, bayType = 'regular') => {
      const lot = lots.find((l) => l.id === lotId);
      if (!lot) return false;
      const reasonText = (reason) =>
        reason === 'okuFull' ? okuText(settings.language, 'okuFull') : t(reason);
      if (reservation) {
        showNotice(t('alreadyReserved'), 'warn', true);
        return false;
      }
      const full = bayType === 'oku' ? freeOku(lot) <= 0 : freeSpaces(lot) <= 0;
      if (full) {
        showNotice(reasonText(bayType === 'oku' ? 'okuFull' : 'lotFull'), 'warn', true);
        return false;
      }
      try {
        const result = await store.reserve(deviceIdRef.current, lotId, profile, bayType);
        if (!result.ok) {
          showNotice(reasonText(result.reason), 'warn', true);
          return false;
        }
        setReservation(result.reservation); // show it straight away; the store confirms it
        speak(
          bayType === 'oku'
            ? okuText(settings.language, 'reservedOkuSpeech', { lot: lotShort(lot), min: HOLD_MINUTES })
            : t('reservedSpeech', { lot: lotShort(lot), min: HOLD_MINUTES })
        );
        setStack([{ name: 'home' }, { name: 'reservation' }]);
        return true;
      } catch (e) {
        networkError();
        return false;
      }
    },
    [lots, reservation, profile, store, speak, showNotice, networkError, t, lotShort, settings.language]
  );

  const cancelReservation = useCallback(async () => {
    if (!reservation) {
      showNotice(t('nothingToCancel'), 'info', true);
      return;
    }
    try {
      await store.release(deviceIdRef.current);
      setReservation(null);
      showNotice(t('cancelledMsg'), 'info', true);
    } catch (e) {
      networkError();
    }
  }, [reservation, store, showNotice, networkError, t]);

  const checkIn = useCallback(async () => {
    if (!reservation) {
      showNotice(t('nothingToCheckIn'), 'info', true);
      return;
    }
    if (reservation.status === 'checkedIn') {
      showNotice(t('alreadyCheckedIn'), 'info', true);
      return;
    }
    const lot = lots.find((l) => l.id === reservation.lotId);
    const update = { status: 'checkedIn', checkedInAt: Date.now() };
    try {
      await store.update(deviceIdRef.current, update);
      setReservation((r) => (r ? { ...r, ...update } : r));
      speak(t('checkedInSpeech', { lot: lotShort(lot) }));
    } catch (e) {
      networkError();
    }
  }, [reservation, lots, store, showNotice, speak, networkError, t, lotShort]);

  const checkOut = useCallback(async () => {
    if (!reservation || reservation.status !== 'checkedIn') {
      showNotice(t('notCheckedIn'), 'info', true);
      return;
    }
    try {
      await store.release(deviceIdRef.current);
      setReservation(null);
      showNotice(t('checkedOutMsg'), 'info', true);
    } catch (e) {
      networkError();
    }
  }, [reservation, store, showNotice, networkError, t]);

  const navigateTo = useCallback((lot) => {
    Linking.openURL(mapsUrl(lot)).catch(() => {});
  }, []);

  const updateSettings = useCallback((partial) => setSettings((s) => ({ ...s, ...partial })), []);

  // Reset this phone for a new test participant (keeps the shared car park numbers).
  const resetAll = useCallback(async () => {
    try {
      await store.release(deviceIdRef.current);
    } catch (e) {
      // ignore
    }
    await clearState();
    Speech.stop();
    setProfile(null);
    setSettings(DEFAULT_SETTINGS);
    setReservation(null);
    setNotice(null);
    setStack([{ name: 'home' }]);
  }, [store]);

  // Put every car park back to its starting number and clear all reservations (all phones).
  const resetLots = useCallback(async () => {
    try {
      await store.resetAll();
      setReservation(null);
      showNotice(t('resetLotsDone'), 'info', false);
    } catch (e) {
      networkError();
    }
  }, [store, showNotice, networkError, t]);

  const ctx = {
    theme,
    t,
    settings,
    updateSettings,
    profile,
    setProfile,
    lots,
    reservation,
    dataMode,
    now,
    lotName,
    lotShort,
    go,
    back,
    goHome,
    reserveLot,
    cancelReservation,
    checkIn,
    checkOut,
    navigateTo,
    speak,
    showNotice,
    resetAll,
    resetLots,
  };

  // ---- Which screen to show ----
  let content = null;
  if (loaded) {
    const current = stack[stack.length - 1];
    if (!profile) content = <SetupScreen />;
    else if (current.name === 'lot') content = <LotDetailScreen lotId={current.params.lotId} />;
    else if (current.name === 'reservation') content = <ReservationScreen />;
    else if (current.name === 'settings') content = <SettingsScreen />;
    else if (current.name === 'editProfile') content = <SetupScreen editing />;
    else if (current.name === 'voice') content = <VoiceScreen />;
    else content = <HomeScreen />;
  }

  return (
    <AppContext.Provider value={ctx}>
      <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.bg }]}>
        <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} backgroundColor={theme.colors.bg} />
        {notice ? <NoticeBanner notice={notice} onClose={() => setNotice(null)} /> : null}
        <View style={{ flex: 1 }}>{content}</View>
      </SafeAreaView>
    </AppContext.Provider>
  );
}

// Message bar at the top of the screen (feedback for every action).
function NoticeBanner({ notice, onClose }) {
  const { theme, t } = React.useContext(AppContext);
  const c = theme.colors;
  const warn = notice.kind === 'warn';
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.notice,
        {
          backgroundColor: warn ? c.warnBg : c.highlight,
          borderColor: warn ? c.warnText : c.primary,
          borderWidth: theme.isContrast ? 3 : 2,
        },
      ]}
    >
      <Ionicons
        name={warn ? 'alert-circle' : 'information-circle'}
        size={theme.fs(24)}
        color={warn ? c.warnText : c.text}
        style={{ marginRight: 8 }}
      />
      <AppText weight="600" color={warn ? c.warnText : c.text} style={{ flex: 1 }}>
        {notice.text}
      </AppText>
      <TouchableOpacity
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('dismiss')}
        style={styles.noticeClose}
      >
        <Ionicons name="close" size={theme.fs(24)} color={warn ? c.warnText : c.text} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 12,
    marginTop: 8,
    padding: 12,
    borderRadius: 12,
  },
  noticeClose: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
