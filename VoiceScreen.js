import React, { useEffect, useRef, useState } from 'react';
import { View, TouchableOpacity, TextInput, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context';
import { TYPE } from '../theme';
import { findLots, freeSpaces } from '../data/lots';
import { speechLang } from '../i18n';
import { isRecognitionAvailable, startListening, parseCommand } from '../voice';
import { spokenMinutes } from '../utils';
import { AppText, Button, Card, Heading, Screen } from '../components/UI';

// MVP #5: voice commands with spoken results.
// Commands: find parking (near a place), reserve (with a "yes" confirmation),
// check in, check out, cancel, my reservation.
export default function VoiceScreen() {
  const {
    theme, t, settings, lots, reservation, now, lotName, lotShort,
    reserveLot, checkIn, checkOut, cancelReservation, speak, back,
  } = useApp();
  const c = theme.colors;

  const [available] = useState(isRecognitionAvailable);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const [resultIds, setResultIds] = useState([]);
  const [pendingId, setPendingId] = useState(null);
  const [typed, setTyped] = useState('');
  const [message, setMessage] = useState('');
  const stopRef = useRef(null);
  const handlerRef = useRef(null);

  // Stop listening when leaving the screen.
  useEffect(() => () => stopRef.current && stopRef.current(), []);

  const say = (text) => {
    setMessage(text);
    speak(text);
  };

  const handleCommand = (text) => {
    setHeard(text);
    const cmd = parseCommand(text);

    switch (cmd.type) {
      case 'find': {
        const { matched, lots: found } = findLots(lots, cmd.place);
        setPendingId(null);
        if (!matched) {
          setResultIds([]);
          say(t('placeNotFound', { place: cmd.place }));
          return;
        }
        setResultIds(found.map((l) => l.id));
        if (!found.length) {
          say(t('noLotsFound'));
          return;
        }
        const list = found
          .slice(0, 3)
          .map((l) => t('lotSpeech', { lot: lotShort(l), n: freeSpaces(l) }))
          .join('; ');
        say(cmd.place ? t('foundNear', { place: cmd.place, list }) : t('foundLots', { list }));
        return;
      }
      case 'reserve': {
        let target = null;
        if (cmd.place) {
          const { lots: found } = findLots(lots, cmd.place);
          target = found[0] || null;
          if (target) setResultIds(found.map((l) => l.id));
        } else if (resultIds.length) {
          target = lots.find((l) => l.id === resultIds[0] && freeSpaces(l) > 0) || null;
        }
        if (!target) {
          say(t('noSelected'));
          return;
        }
        // Ask before booking, so a quick "Reserve" never books the wrong car park.
        setPendingId(target.id);
        say(t('confirmVoice', { lot: lotShort(target) }));
        return;
      }
      case 'yes': {
        if (pendingId) {
          const id = pendingId;
          setPendingId(null);
          reserveLot(id);
        } else {
          say(t('notUnderstood'));
        }
        return;
      }
      case 'no': {
        setPendingId(null);
        say(t('okNotReserved'));
        return;
      }
      case 'checkin':
        checkIn();
        return;
      case 'checkout':
        checkOut();
        return;
      case 'cancel':
        setPendingId(null);
        cancelReservation();
        return;
      case 'status': {
        if (!reservation) {
          say(t('noReservation'));
          return;
        }
        const lot = lots.find((l) => l.id === reservation.lotId);
        say(
          reservation.status === 'checkedIn'
            ? t('statusCheckedIn', { lot: lotShort(lot) })
            : t('statusReserved', { lot: lotShort(lot), time: spokenMinutes(reservation.expiresAt - now) })
        );
        return;
      }
      default:
        say(t('notUnderstood'));
    }
  };
  handlerRef.current = handleCommand;

  const toggleListening = async () => {
    if (listening) {
      if (stopRef.current) stopRef.current();
      return;
    }
    setListening(true);
    try {
      stopRef.current = await startListening({
        lang: speechLang(settings.language),
        onResult: (text) => handlerRef.current && handlerRef.current(text),
        onEnd: () => setListening(false),
        onError: (err) => {
          setListening(false);
          say(err === 'permission' ? t('voicePermission') : t('voiceError'));
        },
      });
    } catch (e) {
      setListening(false);
      say(t('voiceError'));
    }
  };

  const runTyped = () => {
    if (typed.trim()) {
      handleCommand(typed.trim());
      setTyped('');
    }
  };

  const examples = ['ex_find', 'ex_reserve', 'ex_checkin', 'ex_checkout', 'ex_cancel', 'ex_status'];
  const results = resultIds.map((id) => lots.find((l) => l.id === id)).filter(Boolean);
  const pendingLot = pendingId ? lots.find((l) => l.id === pendingId) : null;

  return (
    <Screen title={t('voiceTitle')} onBack={back}>
      {available ? (
        <View style={styles.micWrap}>
          <TouchableOpacity
            onPress={toggleListening}
            accessibilityRole="button"
            accessibilityLabel={listening ? t('listening') : t('tapToSpeak')}
            style={[
              styles.mic,
              {
                width: theme.fs(130),
                height: theme.fs(130),
                borderRadius: theme.fs(65),
                backgroundColor: listening ? c.full : c.primary,
                borderColor: c.border,
                borderWidth: theme.isContrast ? 4 : 0,
              },
            ]}
          >
            <Ionicons name={listening ? 'stop' : 'mic'} size={theme.fs(56)} color={listening ? '#FFFFFF' : c.primaryText} />
          </TouchableOpacity>
          <AppText weight="700" style={{ marginTop: 10, textAlign: 'center' }}>
            {listening ? t('listening') : t('tapToSpeak')}
          </AppText>
        </View>
      ) : (
        <Card>
          <AppText>{t('voiceUnavailable')}</AppText>
        </Card>
      )}

      {heard ? (
        <AppText color={c.subtext} style={{ marginTop: 12 }}>
          {t('youSaid', { text: heard })}
        </AppText>
      ) : null}

      {message ? (
        <Card highlight style={{ marginTop: 8 }}>
          <View style={styles.row}>
            <Ionicons name="volume-high" size={theme.fs(22)} color={c.text} style={{ marginRight: 8 }} />
            <AppText weight="600" style={{ flex: 1 }} accessibilityLiveRegion="polite">
              {message}
            </AppText>
          </View>
        </Card>
      ) : null}

      {pendingLot ? (
        <Card highlight style={{ marginTop: 8 }}>
          <AppText size={TYPE.heading} weight="700">
            {t('confirmReserveTitle')}
          </AppText>
          <AppText style={{ marginTop: 4 }}>{lotName(pendingLot)}</AppText>
          <Button label={t('yes')} icon="checkmark" onPress={() => handleCommand('yes')} style={{ marginTop: 10 }} />
          <Button label={t('no')} variant="secondary" onPress={() => handleCommand('no')} />
        </Card>
      ) : null}

      {results.length ? (
        <>
          <Heading>{t('results')}</Heading>
          {results.map((l) => (
            <Card key={l.id}>
              <AppText weight="700">{lotName(l)}</AppText>
              <AppText weight="700" color={c.free}>
                {freeSpaces(l) === 1 ? t('oneSpaceLeft') : t('spacesLeft', { n: freeSpaces(l) })}
              </AppText>
              <Button
                label={t('reserve')}
                icon="bookmark"
                onPress={() => {
                  setPendingId(l.id);
                  say(t('confirmVoice', { lot: lotShort(l) }));
                }}
                style={{ marginTop: 8 }}
              />
            </Card>
          ))}
        </>
      ) : null}

      <Heading>{t('tryCommands')}</Heading>
      <View style={styles.chips}>
        {examples.map((key) => (
          <TouchableOpacity
            key={key}
            onPress={() => handleCommand(t(key))}
            accessibilityRole="button"
            accessibilityLabel={t(key)}
            style={[
              styles.chip,
              { backgroundColor: c.card, borderColor: c.border, borderWidth: theme.isContrast ? 3 : 2 },
            ]}
          >
            <AppText weight="600">“{t(key)}”</AppText>
          </TouchableOpacity>
        ))}
      </View>

      <Heading>{t('typeCommand')}</Heading>
      <View style={styles.row}>
        <TextInput
          value={typed}
          onChangeText={setTyped}
          onSubmitEditing={runTyped}
          placeholder={t('ex_find')}
          placeholderTextColor={c.subtext}
          returnKeyType="go"
          accessibilityLabel={t('typeCommand')}
          style={[
            styles.input,
            {
              fontSize: theme.fs(TYPE.body),
              color: c.text,
              backgroundColor: c.card,
              borderColor: c.border,
              borderWidth: theme.isContrast ? 3 : 2,
            },
          ]}
        />
        <Button label={t('go')} onPress={runTyped} style={{ marginLeft: 8, minWidth: 72 }} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  micWrap: { alignItems: 'center', marginVertical: 12 },
  mic: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  chip: { minHeight: 48, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 8, margin: 4, justifyContent: 'center' },
  input: { flex: 1, minHeight: 56, borderRadius: 12, paddingHorizontal: 14 },
});
