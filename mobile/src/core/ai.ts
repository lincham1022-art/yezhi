/**
 * 自帶 AI（選用）：設定、API key、送出前預覽、需求分析
 * 負責人：Claude Code
 *
 * - API key 只存在 expo-secure-store（加密儲存），UI 不能讀回原文。
 * - 只送出非敏感需求白名單（見 ai-gemini.ts buildPayload）；分析結果存回本機 profile.aiFilters。
 */
import * as SecureStore from 'expo-secure-store';
import type { AiProgress } from './ai-gemini';
import { buildPayload, buildPreview, buildPrompt, callGemini, DEFAULT_AI_MODEL, validateFilters } from './ai-gemini';
import { getOptions } from './announcements';
import { API_KEY_STORE_KEY } from './config';
import { emitChange } from './events';
import { getProfile, replaceProfile } from './profile';
import { KEYS, readJson, writeJson } from './storage';
import type { AiDerivedFilters, AiPayloadPreview, AiSettings } from './types';

const DEFAULT_SETTINGS: AiSettings = { enabled: false, provider: 'gemini', model: DEFAULT_AI_MODEL };

export async function getAiSettings(): Promise<AiSettings> {
  return { ...DEFAULT_SETTINGS, ...(await readJson<Partial<AiSettings>>(KEYS.aiSettings, {})) };
}

export async function saveAiSettings(s: AiSettings): Promise<void> {
  await writeJson(KEYS.aiSettings, { ...DEFAULT_SETTINGS, ...s, model: s.model.trim() || DEFAULT_AI_MODEL });
  emitChange();
}

export async function setApiKey(key: string): Promise<void> {
  const k = key.trim();
  if (k.length < 20 || /\s/.test(k)) throw new Error('API key 格式看起來不正確，請重新貼上');
  await SecureStore.setItemAsync(API_KEY_STORE_KEY, k);
  emitChange();
}

export async function hasApiKey(): Promise<boolean> {
  return (await SecureStore.getItemAsync(API_KEY_STORE_KEY)) != null;
}

export async function deleteApiKey(): Promise<void> {
  await SecureStore.deleteItemAsync(API_KEY_STORE_KEY);
  emitChange();
}

/** 送出前給使用者確認的內容（必須先顯示，再呼叫 analyzeNeeds） */
export async function previewAiPayload(): Promise<AiPayloadPreview> {
  const p = await getProfile();
  return buildPreview(p.nonSensitive, p.sensitive);
}

/** 分析非敏感需求 → 篩選條件，存回本機並回傳 */
export async function analyzeNeeds(options: { onProgress?: (p: AiProgress) => void } = {}): Promise<AiDerivedFilters> {
  const settings = await getAiSettings();
  if (!settings.enabled) throw new Error('請先在 AI 設定中啟用自帶 AI');
  const apiKey = await SecureStore.getItemAsync(API_KEY_STORE_KEY);
  if (!apiKey) throw new Error('請先設定你的 Gemini API key');

  const profile = await getProfile();
  const preview = buildPreview(profile.nonSensitive, profile.sensitive);
  if (preview.blocked_reasons.length) throw new Error(preview.blocked_reasons[0]);
  if (!preview.fields.length) throw new Error('請先填寫科系、興趣或目標等非敏感需求');

  // 只把非敏感白名單與公開的公告標籤放進 prompt
  const prompt = buildPrompt(buildPayload(profile.nonSensitive), getOptions().interests);
  const res = await callGemini({ apiKey, model: settings.model, prompt, onProgress: options.onProgress });
  const filters = validateFilters(res.data, res.model);

  const latest = await getProfile();
  await replaceProfile({ ...latest, aiFilters: filters });
  return filters;
}

/** 清除 AI 產生的篩選條件（不刪 key） */
export async function clearAiFilters(): Promise<void> {
  const p = await getProfile();
  await replaceProfile({ ...p, aiFilters: null });
}
