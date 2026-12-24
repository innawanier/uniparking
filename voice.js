// Voice: listening (speech recognition) and understanding simple commands.
//
// Listening uses the `expo-speech-recognition` library. It does NOT work inside the
// normal Expo Go app – it needs a development build (see README). When it is not
// available, the Voice screen still works with tap-to-run commands and typing.

let SR = null;
try {
  // eslint-disable-next-line global-require
  SR = require('expo-speech-recognition');
} catch (e) {
  SR = null;
}

export function isRecognitionAvailable() {
  try {
    const M = SR && SR.ExpoSpeechRecognitionModule;
    if (!M) return false;
    if (typeof M.isRecognitionAvailable === 'function') return !!M.isRecognitionAvailable();
    return true;
  } catch (e) {
    return false;
  }
}

// Start listening. Returns a function that stops listening.
export async function startListening({ lang, onResult, onEnd, onError }) {
  const M = SR.ExpoSpeechRecognitionModule;
  const perm = await M.requestPermissionsAsync();
  if (!perm || !perm.granted) {
    onError && onError('permission');
    onEnd && onEnd();
    return () => {};
  }

  const subs = [];
  const cleanup = () => {
    subs.forEach((s) => s && s.remove && s.remove());
    subs.length = 0;
  };

  subs.push(
    M.addListener('result', (event) => {
      if (event && event.isFinal) {
        const text = event.results && event.results[0] && event.results[0].transcript;
        if (text) onResult(text);
      }
    })
  );
  subs.push(
    M.addListener('error', (event) => {
      onError && onError((event && event.error) || 'error');
    })
  );
  subs.push(
    M.addListener('end', () => {
      cleanup();
      onEnd && onEnd();
    })
  );

  M.start({ lang, interimResults: false, maxAlternatives: 1, continuous: false });

  return () => {
    try {
      M.stop();
    } catch (e) {
      // ignore
    }
  };
}

// Understand a spoken or typed command (English or Bahasa Melayu).
export function parseCommand(input) {
  const s = (input || '').toLowerCase().trim();
  if (!s) return { type: 'unknown' };

  if (/^(yes|ya|yeah|yep|confirm|ok|okay|boleh)\b/.test(s)) return { type: 'yes' };
  if (/^(no|nope|tidak|tak|jangan)\b/.test(s)) return { type: 'no' };
  if (/(check ?-?out|daftar keluar)/.test(s)) return { type: 'checkout' };
  if (/(check ?-?in|daftar masuk)/.test(s)) return { type: 'checkin' };
  if (/(cancel|batal)/.test(s)) return { type: 'cancel' };
  if (/(my reservation|status|tempahan saya)/.test(s)) return { type: 'status' };
  if (/(reserve|book|tempah)/.test(s)) return { type: 'reserve', place: extractPlace(s) };
  if (/(find|search|look for|cari|parking|park|where|mana)/.test(s)) return { type: 'find', place: extractPlace(s) };
  return { type: 'unknown' };
}

function extractPlace(s) {
  const m = s.match(/(?:near|nearby|at|around|dekat|berdekatan|di|kat)\s+(.+)$/);
  return m ? m[1].replace(/[.?!]+$/, '').trim() : '';
}
