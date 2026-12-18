/**
 * 問 AI：這則公告適合我嗎？（存取本機快取、呼叫 Gemini）。負責人：Claude Code
 * 回答只存在本機；同一則公告不重複呼叫（除非 refresh）；公告或需求改了就標記過期。
 */
import * as SecureStore from 'expo-secure-store';
import { getAiSettings } from './ai';
import { ADVICE_SCHEMA, adviceDigest, buildAdvicePayload, buildAdvicePreview, buildAdvicePrompt, validateAdvice } from './advice-gemini';
import { callGemini, DEFAULT_AI_MODEL, type AiProgress } from './ai-gemini';
import { getAnnouncement } from './announcements';
import { API_KEY_STORE_KEY } from './config';
import { emitChange } from './events';
import { getProfile } from './profile';
import { KEYS, readJson, writeJson } from './storage';
import type { AiPayloadPreview, AiStatus, AnnouncementAdvice } from './types';

type AdviceMap = Record<string, AnnouncementAdvice>;

export async function getAiStatus(): Promise<AiStatus> {
  const [s, key] = await Promise.all([getAiSettings(), SecureStore.getItemAsync(API_KEY_STORE_KEY)]);
  const has_key = key != null;
  return { enabled: s.enabled, has_key, ready: s.enabled && has_key };
}

/** 送出前要給使用者確認的內容（公告公開內容＋興趣、目標、偏好）。`blocked_reasons` 非空時不能送出。 */
export async function previewAdvicePayload(announcementId: string): Promise<AiPayloadPreview> {
  const [a, p] = await Promise.all([getAnnouncement(announcementId), getProfile()]);
  if (!a) throw new Error('找不到這則公告');
  return buildAdvicePreview(a, p.nonSensitive);
}

/** 已存的建議；沒問過回傳 null。公告或你的需求改過了，`stale` 為 true。 */
export async function getAnnouncementAdvice(announcementId: string): Promise<AnnouncementAdvice | null> {
  const saved = (await readJson<AdviceMap>(KEYS.advice, {}))[announcementId];
  if (!saved) return null;
  const [a, p] = await Promise.all([getAnnouncement(announcementId), getProfile()]);
  const stale = !a || adviceDigest(a, p.nonSensitive) !== saved.input_digest;
  return { ...saved, stale };
}

/**
 * 問 AI 這則公告適不適合我。已問過且沒過期（或沒要求 refresh）就直接回傳本機的回答，不再呼叫。
 * 呼叫前 UI 必須先顯示 previewAdvicePayload() 並取得使用者確認。失敗時丟出繁體中文錯誤訊息（可直接顯示）。
 */
export async function askAboutAnnouncement(announcementId: string, options: { refresh?: boolean; onProgress?: (p: AiProgress) => void } = {}): Promise<AnnouncementAdvice> {
  const cached = await getAnnouncementAdvice(announcementId);
  if (cached && !options.refresh) return cached;

  const status = await getAiStatus();
  if (!status.enabled) throw new Error('請先在 AI 設定中啟用自帶 AI');
  if (!status.has_key) throw new Error('請先設定你的 Gemini API key');
  const [a, p, settings] = await Promise.all([getAnnouncement(announcementId), getProfile(), getAiSettings()]);
  if (!a) throw new Error('找不到這則公告');
  const preview = buildAdvicePreview(a, p.nonSensitive);
  if (preview.blocked_reasons.length) throw new Error(preview.blocked_reasons[0]);

  const apiKey = (await SecureStore.getItemAsync(API_KEY_STORE_KEY)) as string;
  const model = settings.model || DEFAULT_AI_MODEL;
  const today = new Date().toLocaleDateString('sv');
  const res = await callGemini({ apiKey, model, prompt: buildAdvicePrompt(buildAdvicePayload(a, p.nonSensitive), today), schema: ADVICE_SCHEMA, onProgress: options.onProgress });
  const advice = validateAdvice(res.data, announcementId, res.model, adviceDigest(a, p.nonSensitive));

  const all = await readJson<AdviceMap>(KEYS.advice, {});
  await writeJson(KEYS.advice, { ...all, [announcementId]: advice });
  emitChange();
  return advice;
}

/** 刪除某則（或全部）AI 建議 */
export async function clearAnnouncementAdvice(announcementId?: string): Promise<void> {
  if (!announcementId) {
    await writeJson(KEYS.advice, {});
  } else {
    const all = await readJson<AdviceMap>(KEYS.advice, {});
    delete all[announcementId];
    await writeJson(KEYS.advice, all);
  }
  emitChange();
}
