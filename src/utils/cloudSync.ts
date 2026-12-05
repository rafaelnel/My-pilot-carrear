import {
  db,
  doc,
  getDoc,
  setDoc,
  User,
  OperationType,
  handleFirestoreError
} from '../firebase';
import { Driver, GameSettings } from '../types';
import { migrateDriverAttributes, migrateDriverNamesAndTeams } from './browserCache';

export interface CloudSaveDocument {
  uid: string;
  slotsJson: string;
  settingsJson: string;
  lastDeletedDriverJson?: string;
  updatedAt: string;
  displayName?: string;
  photoURL?: string;
}

const CATEGORY_TIER_WEIGHT: Record<Driver['category'], number> = {
  kart: 0,
  f3: 100000,
  f2: 200000,
  f1: 300000,
};

/**
 * Calculates a monotonic numerical progress score for a driver career
 * so that when merging local and cloud saves, the most advanced progress wins.
 */
export function getDriverProgressScore(driver: Driver | null | undefined): number {
  if (!driver) return -1;
  const categoryScore = CATEGORY_TIER_WEIGHT[driver.category] || 0;
  const seasonsScore = Math.max(0, (driver.careerStats?.seasons || 1) - 1) * 15000;
  const racesScore = (driver.careerStats?.races || 0) * 500 + (driver.currentRaceIndex || 0) * 120;
  const championshipsScore = (driver.careerStats?.championships || 0) * 12000;
  const winsScore = (driver.careerStats?.wins || 0) * 350;
  const pointsScore = (driver.careerStats?.points || 0) * 15;
  const normAttrs = migrateDriverAttributes(driver.attributes);
  const attrsSum =
    normAttrs.speed +
    normAttrs.technique +
    normAttrs.combat +
    normAttrs.focus +
    normAttrs.strategy;
  const moneyScore = Math.round((driver.money || 0) * 10);
  const xpScore = driver.trainingPoints || 0;

  return (
    categoryScore +
    seasonsScore +
    racesScore +
    championshipsScore +
    winsScore +
    pointsScore +
    attrsSum * 5 +
    moneyScore +
    xpScore
  );
}

function isSameDriverIdentity(a: Driver, b: Driver): boolean {
  return (
    a.name.trim().toLowerCase() === b.name.trim().toLowerCase() &&
    a.nationality === b.nationality
  );
}

/**
 * Smartly merges local 4 slots and cloud 4 slots:
 * 1. Empty slots are filled from whichever side has a driver.
 * 2. If both local and cloud have a driver in the same slot:
 *    - Keeps the one with the higher career progress score (or newer lastSaved timestamp on tie).
 *    - If the two drivers are different identities and there is an empty slot available,
 *      relocates the secondary driver to an empty slot so no career is lost.
 */
export function mergeLocalAndCloudSlots(
  localSlots: (Driver | null)[],
  cloudSlots: (Driver | null)[]
): {
  mergedSlots: (Driver | null)[];
  hadChangesFromCloud: boolean;
  hadChangesFromLocal: boolean;
} {
  const normalizedLocal: (Driver | null)[] = [0, 1, 2, 3].map((i) => localSlots[i] || null);
  const normalizedCloud: (Driver | null)[] = [0, 1, 2, 3].map((i) => cloudSlots[i] || null);

  const merged: (Driver | null)[] = [null, null, null, null];
  const displacedDrivers: Driver[] = [];

  for (let i = 0; i < 4; i++) {
    const loc = normalizedLocal[i];
    const cld = normalizedCloud[i];

    if (!loc && !cld) {
      merged[i] = null;
    } else if (loc && !cld) {
      merged[i] = { ...loc, id: i };
    } else if (!loc && cld) {
      merged[i] = { ...cld, id: i };
    } else if (loc && cld) {
      const locScore = getDriverProgressScore(loc);
      const cldScore = getDriverProgressScore(cld);

      let keepCloud = false;
      if (cldScore > locScore) {
        keepCloud = true;
      } else if (cldScore === locScore) {
        const locTime = loc.lastSaved ? Date.parse(loc.lastSaved) || 0 : 0;
        const cldTime = cld.lastSaved ? Date.parse(cld.lastSaved) || 0 : 0;
        keepCloud = cldTime >= locTime;
      }

      if (keepCloud) {
        merged[i] = { ...cld, id: i };
        if (!isSameDriverIdentity(loc, cld)) {
          displacedDrivers.push(loc);
        }
      } else {
        merged[i] = { ...loc, id: i };
        if (!isSameDriverIdentity(loc, cld)) {
          displacedDrivers.push(cld);
        }
      }
    }
  }

  // Place any displaced distinct driver into available empty slots if not already present
  for (const displaced of displacedDrivers) {
    const alreadyExists = merged.some(
      (s) => s !== null && isSameDriverIdentity(s, displaced)
    );
    if (!alreadyExists) {
      const emptyIdx = merged.findIndex((s) => s === null);
      if (emptyIdx !== -1) {
        merged[emptyIdx] = { ...displaced, id: emptyIdx };
      }
    }
  }

  const sanitizedMerged = merged.map((slot, idx) =>
    slot ? migrateDriverNamesAndTeams(slot, idx) : null
  );

  const mergedJson = JSON.stringify(sanitizedMerged);
  const localJson = JSON.stringify(normalizedLocal);
  const cloudJson = JSON.stringify(normalizedCloud);

  return {
    mergedSlots: sanitizedMerged,
    hadChangesFromCloud: mergedJson !== localJson,
    hadChangesFromLocal: mergedJson !== cloudJson,
  };
}

/**
 * Fetches the user's cloud save document from Firestore, merges with local state,
 * persists the merged state back to Firestore if needed, and returns the unified state.
 */
export async function syncWithCloudOnLogin(
  user: User,
  localSlots: (Driver | null)[],
  localSettings: GameSettings,
  localLastDeleted: { slotIndex: number; driver: Driver } | null
): Promise<{
  slots: (Driver | null)[];
  settings: GameSettings;
  lastDeletedDriverSlot: { slotIndex: number; driver: Driver } | null;
  syncedAt: string;
  restoredFromCloud: boolean;
}> {
  const path = `userSaves/${user.uid}`;
  const docRef = doc(db, 'userSaves', user.uid);

  let snap;
  try {
    snap = await getDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  const nowIso = new Date().toISOString();

  if (!snap || !snap.exists()) {
    // First login for this Google account: upload current local progress to cloud
    const initialDoc: CloudSaveDocument = {
      uid: user.uid,
      slotsJson: JSON.stringify(localSlots),
      settingsJson: JSON.stringify(localSettings),
      lastDeletedDriverJson: localLastDeleted ? JSON.stringify(localLastDeleted) : '',
      updatedAt: nowIso,
      displayName: user.displayName || 'Piloto APEX',
      photoURL: user.photoURL || '',
    };

    try {
      await setDoc(docRef, initialDoc);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }

    return {
      slots: localSlots,
      settings: localSettings,
      lastDeletedDriverSlot: localLastDeleted,
      syncedAt: nowIso,
      restoredFromCloud: false,
    };
  }

  const data = snap.data() as CloudSaveDocument;
  let cloudSlots: (Driver | null)[] = [null, null, null, null];
  let cloudSettings: GameSettings = localSettings;
  let cloudLastDeleted: { slotIndex: number; driver: Driver } | null = null;

  try {
    if (data.slotsJson) {
      const parsed = JSON.parse(data.slotsJson);
      if (Array.isArray(parsed)) {
        cloudSlots = [0, 1, 2, 3].map((i) => parsed[i] || null);
      }
    }
  } catch (e) {
    console.error('Erro ao ler slots da nuvem', e);
  }

  try {
    if (data.settingsJson) {
      const parsedSettings = JSON.parse(data.settingsJson);
      if (parsedSettings && typeof parsedSettings === 'object') {
        cloudSettings = { ...localSettings, ...parsedSettings };
      }
    }
  } catch (e) {
    console.error('Erro ao ler configurações da nuvem', e);
  }

  try {
    if (data.lastDeletedDriverJson) {
      const parsedDel = JSON.parse(data.lastDeletedDriverJson);
      if (parsedDel && parsedDel.driver) {
        cloudLastDeleted = parsedDel;
      }
    }
  } catch (e) {
    console.error('Erro ao ler piloto excluído da nuvem', e);
  }

  const { mergedSlots, hadChangesFromCloud, hadChangesFromLocal } = mergeLocalAndCloudSlots(
    localSlots,
    cloudSlots
  );

  const mergedLastDeleted = localLastDeleted || cloudLastDeleted;

  if (hadChangesFromLocal) {
    const updatedDoc: CloudSaveDocument = {
      uid: user.uid,
      slotsJson: JSON.stringify(mergedSlots),
      settingsJson: JSON.stringify(cloudSettings),
      lastDeletedDriverJson: mergedLastDeleted ? JSON.stringify(mergedLastDeleted) : '',
      updatedAt: nowIso,
      displayName: user.displayName || 'Piloto APEX',
      photoURL: user.photoURL || '',
    };

    try {
      await setDoc(docRef, updatedDoc);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  return {
    slots: mergedSlots,
    settings: cloudSettings,
    lastDeletedDriverSlot: mergedLastDeleted,
    syncedAt: nowIso,
    restoredFromCloud: hadChangesFromCloud,
  };
}

/**
 * Saves current slots, settings, and deleted driver backup to Firestore for an authenticated user.
 */
export async function saveProgressToCloud(
  user: User,
  slots: (Driver | null)[],
  settings: GameSettings,
  lastDeletedDriverSlot: { slotIndex: number; driver: Driver } | null
): Promise<string> {
  const path = `userSaves/${user.uid}`;
  const docRef = doc(db, 'userSaves', user.uid);
  const nowIso = new Date().toISOString();

  const payload: CloudSaveDocument = {
    uid: user.uid,
    slotsJson: JSON.stringify(slots),
    settingsJson: JSON.stringify(settings),
    lastDeletedDriverJson: lastDeletedDriverSlot ? JSON.stringify(lastDeletedDriverSlot) : '',
    updatedAt: nowIso,
    displayName: user.displayName || 'Piloto APEX',
    photoURL: user.photoURL || '',
  };

  try {
    await setDoc(docRef, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }

  return nowIso;
}
