/**
 * 個人資料（只存本機）。負責人：Claude Code
 */
import { emitChange } from './events';
import { KEYS, readJson, writeJson } from './storage';
import type { NonSensitiveProfile, Profile, SensitiveProfile } from './types';

export function emptyProfile(): Profile {
  return {
    sensitive: { name: null, student_id: null, economic_status: null, identities: null, avg_score: null },
    nonSensitive: {
      college: null,
      department: null,
      degree: null,
      grade: null,
      interests: [],
      goals: [],
      preferences: { avoid_interview: false, prefer_online: false, team: 'any' },
      free_text: '',
    },
    aiFilters: null,
    updated_at: null,
  };
}

let cache: Profile | null = null;

export async function getProfile(): Promise<Profile> {
  if (!cache) {
    const stored = await readJson<Profile | null>(KEYS.profile, null);
    const base = emptyProfile();
    cache = stored
      ? {
          ...base,
          ...stored,
          sensitive: { ...base.sensitive, ...stored.sensitive },
          nonSensitive: {
            ...base.nonSensitive,
            ...stored.nonSensitive,
            preferences: { ...base.nonSensitive.preferences, ...stored.nonSensitive?.preferences },
          },
        }
      : base;
  }
  return cache;
}

async function persist(next: Profile): Promise<void> {
  cache = next;
  await writeJson(KEYS.profile, next);
  emitChange();
}

export async function saveSensitiveProfile(p: SensitiveProfile): Promise<void> {
  const cur = await getProfile();
  await persist({ ...cur, sensitive: { ...p }, updated_at: new Date().toISOString() });
}

export async function saveNonSensitiveProfile(p: NonSensitiveProfile): Promise<void> {
  const cur = await getProfile();
  const changed = JSON.stringify(cur.nonSensitive) !== JSON.stringify(p);
  const aiFilters = cur.aiFilters && changed ? { ...cur.aiFilters, stale: true } : cur.aiFilters;
  await persist({ ...cur, nonSensitive: { ...p }, aiFilters, updated_at: new Date().toISOString() });
}

/** 內部用：整份覆寫（Demo 載入、AI 篩選條件） */
export async function replaceProfile(p: Profile): Promise<void> {
  await persist(p);
}

export function resetProfileCache(): void {
  cache = null;
}
