import { Platform } from 'react-native';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';
import { db } from '../config/firebase';

const PLAYER_ID_KEY = 'mai_tesoros_player_id_v1';
const WON_PRIZE_KEY = 'mai_tesoros_won_prize_v1';

let memoryPlayerId: string | null = null;
let memoryWonPrize: WonPrizeRecord | null = null;

export interface WonPrizeRecord {
  playerId: string;
  premio: string;
  codigoCanje: string;
  codigoQr?: string;
}

function createRandomId(): string {
  const rand = Math.random().toString(36).substring(2, 10);
  const time = Date.now().toString(36);
  return `mai_${time}_${rand}`;
}

function readWindowNameStore(): Record<string, string> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return {};
  try {
    if (window.name && window.name.startsWith('{')) {
      return JSON.parse(window.name) as Record<string, string>;
    }
  } catch {
    // Ignorar si window.name no es JSON válido
  }
  return {};
}

function writeWindowNameStore(key: string, value: string): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    const current = readWindowNameStore();
    current[key] = value;
    window.name = JSON.stringify(current);
  } catch {
    // Ignorar si no se puede escribir window.name
  }
}

export function getOrCreatePlayerId(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      const existing = window.localStorage.getItem(PLAYER_ID_KEY);
      if (existing) {
        memoryPlayerId = existing;
        writeWindowNameStore(PLAYER_ID_KEY, existing);
        return existing;
      }
    } catch {
      // Tracking Prevention bloqueó localStorage: usamos respaldo
    }

    const fromWindowName = readWindowNameStore()[PLAYER_ID_KEY];
    if (fromWindowName) {
      memoryPlayerId = fromWindowName;
      return fromWindowName;
    }

    if (memoryPlayerId) {
      return memoryPlayerId;
    }

    const fresh = createRandomId();
    memoryPlayerId = fresh;
    writeWindowNameStore(PLAYER_ID_KEY, fresh);
    try {
      window.localStorage.setItem(PLAYER_ID_KEY, fresh);
    } catch {
      // Ignorar si está bloqueado
    }
    return fresh;
  }

  if (!memoryPlayerId) {
    memoryPlayerId = createRandomId();
  }
  return memoryPlayerId;
}

export function saveWonPrizeLocally(record: WonPrizeRecord): void {
  memoryWonPrize = record;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    writeWindowNameStore(WON_PRIZE_KEY, JSON.stringify(record));
    try {
      window.localStorage.setItem(WON_PRIZE_KEY, JSON.stringify(record));
    } catch {
      // Ignorar si está bloqueado
    }
  }
}

export function getWonPrizeLocally(): WonPrizeRecord | null {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(WON_PRIZE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as WonPrizeRecord;
        if (parsed?.codigoCanje) {
          memoryWonPrize = parsed;
          return parsed;
        }
      }
    } catch {
      // Ignorar si está bloqueado
    }

    const fromWindowName = readWindowNameStore()[WON_PRIZE_KEY];
    if (fromWindowName) {
      try {
        const parsed = JSON.parse(fromWindowName) as WonPrizeRecord;
        if (parsed?.codigoCanje) {
          memoryWonPrize = parsed;
          return parsed;
        }
      } catch {
        // Ignorar
      }
    }
  }
  return memoryWonPrize;
}

export async function findExistingPrizeForPlayer(
  playerId: string
): Promise<WonPrizeRecord | null> {
  const localRecord = getWonPrizeLocally();
  if (localRecord && localRecord.playerId === playerId) {
    return localRecord;
  }

  try {
    const q = query(
      collection(db, 'canjes'),
      where('playerId', '==', playerId),
      limit(1)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const data = snap.docs[0].data();
      const record: WonPrizeRecord = {
        playerId,
        premio: data.premio || 'Premio MAI Cosmetics',
        codigoCanje: data.codigoCanje || '',
        codigoQr: data.codigoQr || '',
      };
      console.log('Canje previo encontrado en Firestore:', record);
      saveWonPrizeLocally(record);
      return record;
    }
  } catch (err) {
    console.error('Error al consultar historial de canjes en Firestore:', err);
  }

  return localRecord;
}