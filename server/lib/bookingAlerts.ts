import type { Express, Response } from "express";
import { randomBytes } from "crypto";
import { eq } from "drizzle-orm";
import { appSettings, type Consultation } from "@shared/schema";
import { db } from "../db";
import { storage } from "../storage";
import { authMiddleware, adminOnly } from "../routes";
import { escapeHtml } from "./escapeHtml";
import { sendNewConsultationEmail } from "./email";

/** Tells the owner about every booking: on Telegram once a chat is linked, by email until then or if Telegram fails. */

const TELEGRAM = process.env.TELEGRAM_API_URL || "https://api.telegram.org";
const SITE = process.env.SITE_URL || "https://creativecode-jo.com";
const ADMIN_URL = `${SITE}/admin/consultations`;
const KEY = "telegram";

interface Telegram { token: string; bot: string; code: string; chats: { id: number; name: string }[] }

async function read(): Promise<Telegram | null> {
  const [row] = await db.select().from(appSettings).where(eq(appSettings.key, KEY));
  return (row?.value as Telegram) ?? null;
}
async function write(value: Telegram) {
  await db.insert(appSettings).values({ key: KEY, value }).onConflictDoUpdate({ target: appSettings.key, set: { value } });
}

class TelegramError extends Error { constructor(public code: number, message: string) { super(message); } }

async function call(token: string, method: string, body: object = {}): Promise<any> {
  const res = await fetch(`${TELEGRAM}/bot${token}/${method}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000),
  });
  const data = await res.json().catch(() => null) as any;
  if (!data?.ok) throw new TelegramError(data?.error_code || res.status, data?.description || `HTTP ${res.status}`);
  return data.result;
}

const SERVICES: Record<string, string> = {
  website: "موقع ويب", mobile: "تطبيق موبايل", ai: "ذكاء اصطناعي", system: "نظام إدارة", automation: "أتمتة العمليات", consulting: "استشارة تقنية",
};
const day = (d: string) => {
  const date = new Date(`${d}T12:00:00Z`);
  return isNaN(+date) ? d : date.toLocaleDateString("ar-JO-u-nu-latn", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
};
const hour = (t: string) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t);
  return m ? `${+m[1] % 12 || 12}:${m[2]} ${+m[1] < 12 ? "صباحاً" : "مساءً"}` : t;
};
/** Digits with a country code; a local Jordanian number gets 962. */
export const international = (phone: string) => {
  const digits = phone.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/\D/g, "").replace(/^00/, "");
  if (/^07\d{8}$/.test(digits)) return `962${digits.slice(1)}`;
  if (/^7\d{8}$/.test(digits)) return `962${digits}`;
  return digits.length >= 10 && digits.length <= 15 && !digits.startsWith("0") ? digits : null;
};

function describe(c: Consultation) {
  const service = SERVICES[c.serviceType] || c.serviceType;
  const phone = international(c.phone);
  const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);
  const rows: [string, string][] = [
    ["الاسم", cut(c.name, 120)],
    ["الهاتف", phone ? `+${phone}` : cut(c.phone, 40)],
    ["الإيميل", cut(c.email, 160)],
    ["الخدمة", cut(service, 80)],
    ["الموعد", `${cut(day(c.consultationDate), 60)}، ${cut(hour(c.consultationTime), 40)}`],
  ];
  if (c.companyName) rows.splice(1, 0, ["الشركة", cut(c.companyName, 120)]);
  if (c.message) rows.push(["الفكرة", cut(c.message, 1500)]);
  const hello = `مرحباً ${cut(c.name, 60)}، معك Creative Code بخصوص حجز استشارة ${cut(service, 80)}.`;
  return { rows, whatsappUrl: phone && `https://wa.me/${phone}?text=${encodeURIComponent(hello)}` };
}

// Client portal emails share the same free Resend quota, so a flood of fake bookings must not use it up.
const DAILY_EMAILS = 30;
let sent: number[] = [];

export async function notifyBooking(c: Consultation, heading = "🔔 حجز استشارة جديد"): Promise<"telegram" | "email"> {
  const { rows, whatsappUrl } = describe(c);
  const settings = await read();
  if (settings?.chats.length) {
    const text = `<b>${heading}</b>\n\n${rows.map(([label, value]) => `<b>${label}:</b> ${escapeHtml(value)}`).join("\n")}`;
    const inline_keyboard = [
      ...(whatsappUrl ? [[{ text: "راسل العميل على واتساب", url: whatsappUrl }]] : []),
      [{ text: "افتح الحجوزات", url: ADMIN_URL }],
    ];
    const results = await Promise.allSettled(settings.chats.map((chat) =>
      call(settings.token, "sendMessage", { chat_id: chat.id, text, parse_mode: "HTML", link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard } })));
    results.forEach((r) => { if (r.status === "rejected") console.error("Telegram alert failed:", r.reason?.message); });
    if (results.some((r) => r.status === "fulfilled")) return "telegram";
  }
  sent = sent.filter((t) => Date.now() - t < 86_400_000);
  if (sent.length >= DAILY_EMAILS) throw new Error("daily alert email limit reached");
  sent.push(Date.now());
  await sendNewConsultationEmail({ to: await adminEmails(), rows, whatsappUrl, adminUrl: ADMIN_URL });
  return "email";
}

const adminEmails = async () => (await storage.getAllUsers()).filter((u) => u.role === "admin").map((u) => u.email);

/** What the admin page may see. The token stays on the server. */
async function view(s: Telegram | null) {
  return {
    bot: s?.bot ?? null,
    link: s ? `https://t.me/${s.bot}?start=${s.code}` : null,
    chats: s?.chats ?? [],
    emails: process.env.RESEND_API_KEY && process.env.FROM_EMAIL ? await adminEmails() : [],
  };
}

function fail(res: Response, err: any) {
  console.error("Booking alerts error:", err.message);
  if (err instanceof TelegramError && (err.code === 401 || err.code === 404)) return res.status(400).json({ message: "الرمز غير صحيح، انسخه من BotFather مرة ثانية" });
  res.status(502).json({ message: "تعذّر الوصول إلى تيليجرام، جرّب بعد قليل" });
}

export function registerNotificationRoutes(app: Express) {
  const base = "/api/admin/booking-alerts";
  app.use(base, authMiddleware, adminOnly);

  app.get(base, async (_req, res) => {
    try { res.json(await view(await read())); } catch (err) { fail(res, err); }
  });

  app.post(`${base}/telegram`, async (req, res) => {
    const token = /\d{6,}:[\w-]{30,}/.exec(String(req.body.token || ""))?.[0];
    if (!token) return res.status(400).json({ message: "الرمز غير مكتمل، انسخه كاملاً من رسالة BotFather" });
    try {
      const me = await call(token, "getMe");
      const hook = await call(token, "getWebhookInfo");
      if (hook.url) return res.status(400).json({ message: "هذا البوت مستخدم في نظام آخر، أنشئ بوتاً جديداً" });
      const settings: Telegram = { token, bot: me.username, code: randomBytes(12).toString("hex"), chats: [] };
      await write(settings);
      res.json(await view(settings));
    } catch (err) { fail(res, err); }
  });

  // The page asks this while it waits for someone to press Start. Only a chat that opened the private link is added.
  app.post(`${base}/check`, async (_req, res) => {
    try {
      const settings = await read();
      if (!settings) return res.json(await view(null));
      const updates: any[] = await call(settings.token, "getUpdates", { allowed_updates: ["message"] });
      const chat = updates.map((u) => u.message).find((m) => m?.text === `/start ${settings.code}`)?.chat;
      if (chat) {
        const name = [chat.first_name, chat.last_name].filter(Boolean).join(" ") || chat.title || chat.username || "تيليجرام";
        settings.chats = [...settings.chats.filter((c) => c.id !== chat.id), { id: chat.id, name }];
        settings.code = randomBytes(12).toString("hex");
        await write(settings);
        await call(settings.token, "sendMessage", { chat_id: chat.id, text: "✅ تم الربط. كل حجز استشارة من الموقع بيوصلك هون." });
      }
      if (updates.length) await call(settings.token, "getUpdates", { offset: updates[updates.length - 1].update_id + 1, limit: 1 });
      res.json(await view(settings));
    } catch (err) { fail(res, err); }
  });

  app.post(`${base}/test`, async (_req, res) => {
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    try {
      const via = await notifyBooking({
        id: "test", name: "عميل تجريبي", phone: "", email: "test@example.com", companyName: null, serviceType: "website",
        consultationDate: tomorrow, consultationTime: "11:00", message: "هذه رسالة تجربة", status: "pending", adminNotes: null, createdAt: new Date(),
      }, "🧪 تجربة إشعار حجز");
      res.json({ via });
    } catch (err: any) {
      console.error("Test alert failed:", err.message);
      res.status(502).json({ message: "لم تصل رسالة التجربة، تأكد من إعداد البريد أو اربط تيليجرام" });
    }
  });

  app.delete(`${base}/telegram`, async (_req, res) => {
    try {
      await db.delete(appSettings).where(eq(appSettings.key, KEY));
      res.json(await view(null));
    } catch (err) { fail(res, err); }
  });
}
