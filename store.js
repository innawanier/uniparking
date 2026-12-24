// Data layer: where car park counts and reservations are kept.
//
// Live mode (Firebase Firestore): shared by every phone, updates instantly.
//   lots/{lotId}            -> { occupied, capacity, okuOccupied }
//   reservations/{deviceId} -> { lotId, bayType, name, plate, reservedAt, expiresAt, status, warned, checkedInAt }
// Demo mode (no Firebase config): same behaviour, but saved on this phone only.
//
// bayType is 'regular' or 'oku'. Regular spaces and OKU bays are counted separately.
// Both modes have the same functions, so the rest of the app does not care which one is used.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { INITIAL_LOTS, HOLD_MINUTES } from './lots';
import { okuBays } from './oku';
import { firebaseConfig, isFirebaseConfigured } from '../firebaseConfig';

const num = (v) => (Number.isFinite(Number(v)) && v !== null && v !== undefined ? Number(v) : undefined);
const startOcc = (lot) => Math.max(0, Number(lot.occupied) || 0);
const startOku = (lot) => Math.min(okuBays(lot), Math.max(0, Number(lot.okuOccupied) || 0));

const clamp = (n, lot) => Math.min(lot.capacity, Math.max(0, n ?? startOcc(lot)));
const clampOku = (n, lot) => Math.min(okuBays(lot), Math.max(0, n ?? startOku(lot)));

// Combine the fixed car park info (names, location...) with the live counts.
const mergeLots = (counts) =>
  INITIAL_LOTS.map((l) => {
    const c = counts[l.id] || {};
    return { ...l, occupied: clamp(num(c.occupied), l), okuOccupied: clampOku(num(c.okuOccupied), l) };
  });

const fieldFor = (bayType) => (bayType === 'oku' ? 'okuOccupied' : 'occupied');

const newReservation = (lotId, profile, bayType) => {
  const now = Date.now();
  return {
    lotId,
    bayType,
    name: profile.name,
    plate: profile.plate,
    reservedAt: now,
    expiresAt: now + HOLD_MINUTES * 60 * 1000,
    status: 'reserved',
    warned: false,
  };
};

const isExpired = (r) => r && r.status === 'reserved' && r.expiresAt <= Date.now();

// Check there is a free space of the right type. Returns a reason string if not.
function checkSpace(lot, bayType, occupied, okuOcc) {
  if (bayType === 'oku') {
    if (okuOcc >= okuBays(lot)) return 'okuFull';
  } else if (occupied >= lot.capacity) {
    return 'lotFull';
  }
  return null;
}

// ------------------------------------------------------------------
// Live mode: Firebase Firestore
// ------------------------------------------------------------------
function createFirebaseStore() {
  // Loaded only when Firebase is configured.
  // eslint-disable-next-line global-require
  const { initializeApp, getApps } = require('firebase/app');
  // eslint-disable-next-line global-require
  const fs = require('firebase/firestore');

  const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  let db;
  try {
    // Long polling is more reliable on React Native.
    db = fs.initializeFirestore(app, { experimentalForceLongPolling: true });
  } catch (e) {
    db = fs.getFirestore(app);
  }

  const lotRef = (id) => fs.doc(db, 'lots', id);
  const resRef = (deviceId) => fs.doc(db, 'reservations', deviceId);
  const lotDocFor = (lot) => ({
    occupied: startOcc(lot),
    capacity: lot.capacity,
    okuOccupied: startOku(lot),
  });

  // Remove a reservation and free its space (all in one transaction).
  // `onlyIf` lets the sweep release a hold only if it is still expired.
  const release = (deviceId, onlyIf) =>
    fs.runTransaction(db, async (tx) => {
      const rSnap = await tx.get(resRef(deviceId));
      if (!rSnap.exists()) return false;
      const r = rSnap.data();
      if (onlyIf && !onlyIf(r)) return false;
      const lSnap = await tx.get(lotRef(r.lotId));
      if (lSnap.exists()) {
        const field = fieldFor(r.bayType);
        const current = Number(lSnap.data()[field]) || 0;
        tx.set(lotRef(r.lotId), { [field]: Math.max(0, current - 1) }, { merge: true });
      }
      tx.delete(resRef(deviceId));
      return true;
    });

  // Free holds that ran out while their phone was closed.
  const sweepExpired = async () => {
    const snap = await fs.getDocs(
      fs.query(fs.collection(db, 'reservations'), fs.where('expiresAt', '<=', Date.now()))
    );
    const jobs = [];
    snap.forEach((d) => {
      if (d.data().status === 'reserved') jobs.push(release(d.id, isExpired).catch(() => false));
    });
    await Promise.all(jobs);
  };

  return {
    mode: 'live',

    async init() {
      // Create the car park documents the first time the app is used (and for new car parks).
      await fs.runTransaction(db, async (tx) => {
        const snaps = [];
        for (const l of INITIAL_LOTS) snaps.push(await tx.get(lotRef(l.id)));
        snaps.forEach((s, i) => {
          const l = INITIAL_LOTS[i];
          if (!s.exists()) tx.set(lotRef(l.id), lotDocFor(l));
        });
      });
      await sweepExpired();
    },

    subscribeLots(cb, onError) {
      return fs.onSnapshot(
        fs.collection(db, 'lots'),
        (snap) => {
          const counts = {};
          snap.forEach((d) => {
            const data = d.data();
            counts[d.id] = { occupied: data.occupied, okuOccupied: data.okuOccupied };
          });
          cb(mergeLots(counts));
        },
        onError
      );
    },

    subscribeReservation(deviceId, cb, onError) {
      return fs.onSnapshot(resRef(deviceId), (s) => cb(s.exists() ? s.data() : null), onError);
    },

    reserve(deviceId, lotId, profile, bayType = 'regular') {
      return fs.runTransaction(db, async (tx) => {
        const lot = INITIAL_LOTS.find((l) => l.id === lotId);
        const rSnap = await tx.get(resRef(deviceId));
        const lSnap = await tx.get(lotRef(lotId));
        if (rSnap.exists()) return { ok: false, reason: 'alreadyReserved' };
        const data = lSnap.exists() ? lSnap.data() : {};
        const occupied = num(data.occupied) ?? startOcc(lot);
        const okuOcc = num(data.okuOccupied) ?? startOku(lot);
        const reason = checkSpace(lot, bayType, occupied, okuOcc);
        if (reason) return { ok: false, reason };
        const r = newReservation(lotId, profile, bayType);
        tx.set(
          lotRef(lotId),
          {
            capacity: lot.capacity,
            occupied: bayType === 'oku' ? occupied : occupied + 1,
            okuOccupied: bayType === 'oku' ? okuOcc + 1 : okuOcc,
          },
          { merge: true }
        );
        tx.set(resRef(deviceId), r);
        return { ok: true, reservation: r };
      });
    },

    release: (deviceId) => release(deviceId),
    releaseIfExpired: (deviceId) => release(deviceId, isExpired),

    async update(deviceId, partial) {
      await fs.updateDoc(resRef(deviceId), partial);
    },

    sweepExpired,

    // For testing: put every car park back to its starting numbers and remove all reservations.
    async resetAll() {
      const batch = fs.writeBatch(db);
      INITIAL_LOTS.forEach((l) => batch.set(lotRef(l.id), lotDocFor(l)));
      const res = await fs.getDocs(fs.collection(db, 'reservations'));
      res.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    },
  };
}

// ------------------------------------------------------------------
// Demo mode: this phone only
// ------------------------------------------------------------------
const LOCAL_KEY = 'uniparking-local-db-v1';

const startCounts = () =>
  Object.fromEntries(INITIAL_LOTS.map((l) => [l.id, { occupied: startOcc(l), okuOccupied: startOku(l) }]));

function createLocalStore() {
  let counts = startCounts();
  let reservations = {};
  const lotListeners = new Set();
  const resListeners = new Map(); // deviceId -> Set

  const persist = () => AsyncStorage.setItem(LOCAL_KEY, JSON.stringify({ counts, reservations })).catch(() => {});
  const emit = () => {
    const lots = mergeLots(counts);
    lotListeners.forEach((cb) => cb(lots));
    resListeners.forEach((set, id) => set.forEach((cb) => cb(reservations[id] || null)));
    persist();
  };

  const release = (deviceId, onlyIf) => {
    const r = reservations[deviceId];
    if (!r || (onlyIf && !onlyIf(r))) return false;
    const field = fieldFor(r.bayType);
    const c = counts[r.lotId] || {};
    counts[r.lotId] = { ...c, [field]: Math.max(0, (Number(c[field]) || 0) - 1) };
    delete reservations[deviceId];
    emit();
    return true;
  };

  return {
    mode: 'demo',

    async init() {
      try {
        const raw = await AsyncStorage.getItem(LOCAL_KEY);
        if (raw) {
          const saved = JSON.parse(raw);
          Object.entries(saved.counts || {}).forEach(([id, v]) => {
            if (!counts[id]) return; // car park removed from lots.js
            // older saves stored just a number
            counts[id] = typeof v === 'number' ? { ...counts[id], occupied: v } : { ...counts[id], ...v };
          });
          reservations = saved.reservations || {};
        }
      } catch (e) {
        // start fresh
      }
      Object.keys(reservations).forEach((id) => release(id, isExpired));
    },

    subscribeLots(cb) {
      lotListeners.add(cb);
      cb(mergeLots(counts));
      return () => lotListeners.delete(cb);
    },

    subscribeReservation(deviceId, cb) {
      if (!resListeners.has(deviceId)) resListeners.set(deviceId, new Set());
      resListeners.get(deviceId).add(cb);
      cb(reservations[deviceId] || null);
      return () => resListeners.get(deviceId).delete(cb);
    },

    async reserve(deviceId, lotId, profile, bayType = 'regular') {
      const lot = INITIAL_LOTS.find((l) => l.id === lotId);
      if (reservations[deviceId]) return { ok: false, reason: 'alreadyReserved' };
      const c = counts[lotId] || { occupied: startOcc(lot), okuOccupied: startOku(lot) };
      const reason = checkSpace(lot, bayType, c.occupied, c.okuOccupied);
      if (reason) return { ok: false, reason };
      const field = fieldFor(bayType);
      counts[lotId] = { ...c, [field]: (Number(c[field]) || 0) + 1 };
      const r = newReservation(lotId, profile, bayType);
      reservations[deviceId] = r;
      emit();
      return { ok: true, reservation: r };
    },

    async release(deviceId) {
      return release(deviceId);
    },

    async releaseIfExpired(deviceId) {
      return release(deviceId, isExpired);
    },

    async update(deviceId, partial) {
      if (!reservations[deviceId]) return;
      reservations[deviceId] = { ...reservations[deviceId], ...partial };
      emit();
    },

    async sweepExpired() {
      Object.keys(reservations).forEach((id) => release(id, isExpired));
    },

    async resetAll() {
      counts = startCounts();
      reservations = {};
      emit();
    },
  };
}

let store = null;
export function getStore() {
  if (!store) {
    if (isFirebaseConfigured()) {
      try {
        store = createFirebaseStore();
      } catch (e) {
        store = createLocalStore();
      }
    } else {
      store = createLocalStore();
    }
  }
  return store;
}

// A random ID for this phone, so each phone has its own reservation.
const DEVICE_KEY = 'uniparking-device-id';
export async function getDeviceId() {
  try {
    const existing = await AsyncStorage.getItem(DEVICE_KEY);
    if (existing) return existing;
  } catch (e) {
    // ignore
  }
  const id = `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  try {
    await AsyncStorage.setItem(DEVICE_KEY, id);
  } catch (e) {
    // ignore
  }
  return id;
}
