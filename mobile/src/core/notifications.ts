/**
 * 本機通知（不使用任何伺服器或遠端推播）。負責人：Claude Code
 *
 * 1. 截止提醒：已收藏公告在截止前 N 天（預設 3、1）的早上 9:00 提醒。
 * 2. 追蹤單位新公告：該單位的通知開關開啟，且資料更新後出現新公告時，立即通知。
 *
 * 通知設定、追蹤清單只存在本機。Expo Go 可測試本機通知（不支援遠端推播，本專案也不使用）。
 */
import * as Notifications from 'expo-notifications';
import { getSaved } from './announcements';
import { emitChange, subscribe } from './events';
import { KEYS, readJson, writeJson } from './storage';
import { getNotifyingUnitIds, getUnnotifiedPosts, markPostsNotified, setUnitNotifyFlag } from './units';
import type { FollowableUnit, NotificationSettings, Recommendation, UnitPost } from './types';

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = { enabled: false, remind_days_before: [3, 1], saved_only: true };

const CHANNEL_DEADLINE = 'deadline';
const CHANNEL_UNIT = 'unit-posts';
const DEADLINE_PREFIX = 'deadline:';
/** 提醒當天的發送時間（本機時間） */
const REMIND_HOUR = 9;

// ── 純邏輯（可在電腦上測試）─────────────────────
export interface PlannedReminder {
  identifier: string;
  announcement_id: string;
  title: string;
  body: string;
  fire_at: Date;
  days_before: number;
}

/** 計算要排程的截止提醒。只包含未來的提醒時間，且提醒時間一定早於截止時間。 */
export function planReminders(saved: Recommendation[], settings: NotificationSettings, now = new Date()): PlannedReminder[] {
  if (!settings.enabled) return [];
  const days = [...new Set(settings.remind_days_before)].filter((d) => Number.isInteger(d) && d > 0).sort((a, b) => b - a);
  const out: PlannedReminder[] = [];
  for (const r of saved) {
    const a = r.announcement;
    if (!a.deadline_at) continue; // 已收藏就提醒，不看資格判定（使用者自己決定要不要申請）
    const deadline = new Date(a.deadline_at);
    if (Number.isNaN(deadline.getTime()) || deadline <= now) continue;
    const before = out.length;
    for (const n of days) {
      const fire = new Date(deadline);
      fire.setHours(REMIND_HOUR, 0, 0, 0);
      fire.setDate(fire.getDate() - n);
      if (fire <= now || fire >= deadline) continue;
      out.push({
        identifier: `${DEADLINE_PREFIX}${a.id}:${n}`,
        announcement_id: a.id,
        title: n === 1 ? '明天截止：' + a.title.slice(0, 30) : `${n} 天後截止：` + a.title.slice(0, 30),
        body: `截止時間 ${formatDeadline(deadline)}。點開查看申請資格與連結。`,
        fire_at: fire,
        days_before: n,
      });
    }
    if (out.length === before) {
      const fire = new Date(deadline.getTime() - LAST_CALL_HOURS * 3600_000);
      if (fire > now) {
        out.push({
          identifier: `${DEADLINE_PREFIX}${a.id}:last`,
          announcement_id: a.id,
          title: `即將截止：` + a.title.slice(0, 30),
          body: `截止時間 ${formatDeadline(deadline)}，剩不到 ${LAST_CALL_HOURS} 小時。`,
          fire_at: fire,
          days_before: 0,
        });
      }
    }
  }
  return out.sort((x, y) => x.fire_at.getTime() - y.fire_at.getTime());
}

/** 最後提醒的提前時間（小時）：一般提醒時間都已過（例如收藏時離截止不到 3 天），截止前 3 小時再提醒一次 */
const LAST_CALL_HOURS = 3;

function formatDeadline(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** 單位新公告通知的內容（同一單位多則合併成一則通知） */
export function describeUnitPosts(unit: FollowableUnit, posts: UnitPost[]): { title: string; body: string; data: Record<string, string> } {
  const newest = posts[0];
  if (posts.length === 1) {
    return {
      title: `${unit.short_name}新公告`,
      body: newest.title,
      data: newest.announcement_id ? { announcement_id: newest.announcement_id } : { url: newest.url },
    };
  }
  return { title: `${unit.short_name}有 ${posts.length} 則新公告`, body: newest.title, data: { unit_id: unit.id } };
}

// ── 設定與權限 ───────────────────────────────
export async function getNotificationSettings(): Promise<NotificationSettings> {
  return { ...DEFAULT_NOTIFICATION_SETTINGS, ...(await readJson<Partial<NotificationSettings>>(KEYS.notificationSettings, {})) };
}

async function ensurePermission(): Promise<boolean> {
  try {
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    if (!cur.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** 儲存設定。啟用時會請求通知權限；沒拿到權限就不會啟用。成功後重新排程截止提醒。 */
export async function saveNotificationSettings(s: NotificationSettings): Promise<{ permissionGranted: boolean }> {
  let enabled = s.enabled;
  let permissionGranted = true;
  if (enabled) {
    permissionGranted = await ensurePermission();
    if (!permissionGranted) enabled = false;
  }
  await writeJson(KEYS.notificationSettings, { ...s, enabled });
  await rescheduleReminders();
  emitChange();
  return { permissionGranted };
}

/** 開關某個單位的新公告通知。開啟時若通知尚未啟用，會請求權限並一併啟用。 */
export async function setUnitNotify(unitId: string, notify: boolean): Promise<{ permissionGranted: boolean }> {
  if (!notify) {
    await setUnitNotifyFlag(unitId, false);
    return { permissionGranted: true };
  }
  const cur = await getNotificationSettings();
  if (!cur.enabled) {
    const r = await saveNotificationSettings({ ...cur, enabled: true });
    if (!r.permissionGranted) return r;
  } else if (!(await ensurePermission())) {
    return { permissionGranted: false };
  }
  await setUnitNotifyFlag(unitId, true);
  return { permissionGranted: true };
}

// ── 排程 ─────────────────────────────────────
async function ensureChannels(): Promise<void> {
  try {
    // AndroidImportance 在型別檔中有匯出，但 eslint-plugin-import 無法解析 export * 的 enum（誤報）
    /* eslint-disable import/namespace */
    await Notifications.setNotificationChannelAsync(CHANNEL_DEADLINE, { name: '截止提醒', importance: Notifications.AndroidImportance.HIGH });
    await Notifications.setNotificationChannelAsync(CHANNEL_UNIT, { name: '追蹤單位新公告', importance: Notifications.AndroidImportance.DEFAULT });
    /* eslint-enable import/namespace */
  } catch {
    // 非 Android 平台沒有 channel
  }
}

let rescheduling: Promise<number> | null = null;

/** 依目前收藏與設定，重新排程所有截止提醒（先取消舊的）。回傳排程數量。 */
export function rescheduleReminders(now = new Date()): Promise<number> {
  const run = async () => {
    const settings = await getNotificationSettings();
    const existing = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(existing.filter((n) => n.identifier.startsWith(DEADLINE_PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
    if (!settings.enabled || !(await Notifications.getPermissionsAsync()).granted) return 0;
    await ensureChannels();
    const plan = planReminders(await getSaved(), settings, now);
    for (const p of plan) {
      await Notifications.scheduleNotificationAsync({
        identifier: p.identifier,
        content: { title: p.title, body: p.body, data: { announcement_id: p.announcement_id } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.fire_at, channelId: CHANNEL_DEADLINE },
      });
    }
    return plan.length;
  };
  // 同時只跑一個；跑的途中又有變動就等它跑完再重排一次
  rescheduling = (rescheduling ?? Promise.resolve(0)).catch(() => 0).then(run);
  return rescheduling;
}

/** 目前已排程的截止提醒（給設定畫面或除錯顯示） */
export async function getScheduledReminders(): Promise<{ identifier: string; title: string; fire_at: Date | null }[]> {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  return all
    .filter((n) => n.identifier.startsWith(DEADLINE_PREFIX))
    .map((n) => {
      const t = n.trigger as { value?: number; date?: number } | null;
      const ts = t?.value ?? t?.date;
      return { identifier: n.identifier, title: n.content.title ?? '', fire_at: ts ? new Date(ts) : null };
    });
}

/**
 * 檢查追蹤單位有沒有新公告，有就發通知。App 啟動時與公告資料更新後呼叫。
 * 只通知「開了通知的單位」，且每則公告只通知一次。
 */
export async function checkUnitUpdates(): Promise<number> {
  const settings = await getNotificationSettings();
  if (!settings.enabled || (await getNotifyingUnitIds()).length === 0) return 0;
  if (!(await Notifications.getPermissionsAsync()).granted) return 0;
  const pending = await getUnnotifiedPosts();
  if (!pending.length) return 0;
  await ensureChannels();
  const byUnit = new Map<string, { unit: FollowableUnit; posts: UnitPost[] }>();
  for (const { post, unit } of pending) {
    const g = byUnit.get(unit.id) ?? { unit, posts: [] };
    g.posts.push(post);
    byUnit.set(unit.id, g);
  }
  for (const { unit, posts } of byUnit.values()) {
    const c = describeUnitPosts(unit, posts);
    await Notifications.scheduleNotificationAsync({
      content: { title: c.title, body: c.body, data: c.data },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 1, channelId: CHANNEL_UNIT },
    });
  }
  await markPostsNotified(pending.map((p) => p.post.id));
  return byUnit.size;
}

/** 測試通知：5 秒後出現一則通知，確認手機有顯示（設定畫面可放「傳送測試通知」按鈕） */
export async function sendTestNotification(): Promise<{ permissionGranted: boolean }> {
  if (!(await ensurePermission())) return { permissionGranted: false };
  await ensureChannels();
  await Notifications.scheduleNotificationAsync({
    content: { title: '葉知測試通知', body: '看到這則通知，代表截止提醒與新公告通知可以正常顯示。' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: CHANNEL_DEADLINE },
  });
  return { permissionGranted: true };
}

/** 取消所有本 App 排程中的通知（清除全部資料時使用） */
export async function cancelAllReminders(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // 沒有排程時忽略
  }
}

// ── 初始化與點擊通知 ─────────────────────────
export type NotificationTarget = { type: 'announcement'; id: string } | { type: 'url'; url: string } | { type: 'unit'; unit_id: string };

function toTarget(data: Record<string, unknown> | undefined): NotificationTarget | null {
  if (!data) return null;
  if (typeof data.announcement_id === 'string') return { type: 'announcement', id: data.announcement_id };
  if (typeof data.url === 'string' && /^https?:\/\//.test(data.url)) return { type: 'url', url: data.url };
  if (typeof data.unit_id === 'string') return { type: 'unit', unit_id: data.unit_id };
  return null;
}

/**
 * 使用者點通知時呼叫 handler（App 在背景或被通知開啟都會觸發）。
 * 根版面用它導向公告詳情；回傳取消訂閱函式。
 */
export function onNotificationTap(handler: (target: NotificationTarget) => void): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener((resp) => {
    const t = toTarget(resp.notification.request.content.data);
    if (t) handler(t);
  });
  Notifications.getLastNotificationResponseAsync()
    .then((resp) => {
      const t = resp ? toTarget(resp.notification.request.content.data) : null;
      if (t) handler(t);
    })
    .catch(() => undefined);
  return () => sub.remove();
}

let initialized = false;

/** 由 initCore 呼叫：設定前景顯示方式、建立通道、排程截止提醒、檢查單位新公告 */
export async function initNotifications(): Promise<void> {
  if (initialized) return;
  initialized = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  await ensureChannels();
  // 收藏、設定變動後重新排程（延遲 1.5 秒合併連續變動）
  let timer: ReturnType<typeof setTimeout> | null = null;
  subscribe(() => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      rescheduleReminders().catch((e) => console.warn('[notifications] 重新排程失敗', e));
    }, 1500);
  });
  await rescheduleReminders();
  await checkUnitUpdates();
}
