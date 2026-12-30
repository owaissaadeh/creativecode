import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useLocation, useSearch } from "wouter";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import Link from "@/components/site/NavLink";
import HeroScene from "@/components/site/HeroScene";
import { WHATSAPP } from "@/components/site/SiteShell";
import { SERVICE_TYPES } from "@/components/site/art";
import { useTitle } from "@/components/site/useTitle";

const TIMES = ["9:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00"];
const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const hour = (t: string) => { const h = parseInt(t, 10); return `${h > 12 ? h - 12 : h}:00 ${h < 12 ? "صباحاً" : "مساءً"}`; };
/** Slots left on a day: today only offers hours that have not started yet. */
const slots = (d: Date) => { const now = new Date(); return iso(d) === iso(now) ? TIMES.filter((t) => parseInt(t, 10) > now.getHours()) : TIMES; };

const QUESTIONS = ["شو بدك نبني سوا؟", "متى بيناسبك نحكي؟", "مين معنا؟", "كيف نتواصل معك؟", "احكيلنا عن فكرتك"];
const EMPTY = { name: "", phone: "", email: "", companyName: "", serviceType: "", consultationDate: "", consultationTime: "", message: "" };
type Form = typeof EMPTY;

const okPhone = (v: string) => { const n = v.replace(/[٠-٩]/g, "0").replace(/\D/g, ""); return n.length >= 8 && n.length <= 15; };
const okEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

/** What is still missing on a step, or null when it is complete. */
function missing(step: number, f: Form): string | null {
  if (step === 0) return f.serviceType ? null : "اختار نوع الخدمة";
  if (step === 1) return !f.consultationDate ? "اختار اليوم" : !f.consultationTime ? "اختار الساعة" : null;
  if (step === 2) return f.name.trim() ? null : "اكتب اسمك";
  if (step === 3) return !okPhone(f.phone) ? "اكتب رقم هاتف صحيح" : !okEmail(f.email) ? "اكتب بريد إلكتروني صحيح" : null;
  return null;
}

export default function Start() {
  useTitle("ابدأ مشروعك");
  const [, navigate] = useLocation();
  const params = new URLSearchParams(useSearch());
  const asked = params.get("service");
  const [form, setForm] = useState<Form>(() => ({ ...EMPTY, serviceType: SERVICE_TYPES.some((s) => s.value === asked) ? asked! : "" }));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Form | null>(null);
  const top = useRef<HTMLHeadingElement>(null);

  // The step lives in the URL so the phone's back gesture goes one question back.
  const wanted = Math.min(QUESTIONS.length - 1, Math.max(0, Number(params.get("step") || (form.serviceType && asked ? 2 : 1)) - 1 || 0));
  let step = 0;
  while (step < wanted && !missing(step, form)) step++;
  const last = step === QUESTIONS.length - 1;

  const first = useRef(true);
  useEffect(() => {
    setError("");
    window.scrollTo(0, 0);
    if (first.current) { first.current = false; return; }
    top.current?.focus({ preventScroll: true });
  }, [step, done]);

  const set = (patch: Partial<Form>) => { setForm((f) => ({ ...f, ...patch })); setError(""); };
  const go = (n: number) => navigate(`/start?step=${n + 1}`);
  const back = () => (step ? go(step - 1) : navigate("/"));

  const days = useMemo(() => Array.from({ length: 31 }, (_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i); return d; }).filter((d) => slots(d).length), []);
  const day = days.find((d) => iso(d) === form.consultationDate);

  const next = async (e?: FormEvent) => {
    e?.preventDefault();
    const m = missing(step, form);
    if (m) return setError(m);
    if (!last) return go(step + 1);
    setBusy(true); setError("");
    try {
      await apiRequest("POST", "/api/consultations/public", { ...form, name: form.name.trim(), phone: form.phone.trim(), email: form.email.trim() });
      (window as any).fbq?.("track", "Schedule");
      setDone(form); setForm(EMPTY);
    } catch {
      setError("ما وصلنا طلبك. تأكد من الإنترنت وجرّب مرة ثانية، أو راسلنا واتساب.");
    }
    setBusy(false);
  };

  const label = SERVICE_TYPES.find((s) => s.value === (done || form).serviceType)?.label;
  const when = (f: Form) => { const d = days.find((x) => iso(x) === f.consultationDate); return d ? `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}، ${hour(f.consultationTime)}` : ""; };

  if (done) {
    return (
      <main className="page start-done">
        <section className="tile">
          <div className="stage"><HeroScene /></div>
          <div className="copy">
            <h1 ref={top} tabIndex={-1} data-testid="start-done">وصلنا طلبك، شكراً {done.name.trim().split(/\s+/)[0]}!</h1>
            <p>{label} — {when(done)}</p>
            <p>رح نتواصل معك لتأكيد الموعد.</p>
            <div className="acts">
              <Link href="/" className="btn btn-blue">الرئيسية</Link>
              <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="btn btn-soft">راسلنا واتساب</a>
            </div>
          </div>
        </section>
      </main>
    );
  }

  const answers = [label, form.consultationTime && when(form), form.name].slice(0, step).map((text, i) => ({ text, i })).filter((a) => a.text);

  return (
    <main className="start">
      <div className="bar-top">
        <button type="button" className="round" onClick={back} aria-label="رجوع"><ArrowRight className="w-5 h-5" /></button>
        <div className="track" role="progressbar" aria-label="التقدم" aria-valuemin={1} aria-valuemax={QUESTIONS.length} aria-valuenow={step + 1}>
          <motion.i initial={false} animate={{ scaleX: (step + 1) / QUESTIONS.length }} transition={{ type: "spring", stiffness: 160, damping: 24 }} />
        </div>
        <span dir="ltr">{step + 1}/{QUESTIONS.length}</span>
      </div>

      <form onSubmit={next} noValidate>
        {answers.length > 0 && (
          <div className="said">
            {answers.map((a) => <button key={a.i} type="button" onClick={() => go(a.i)} aria-label={`تعديل: ${a.text}`}>{a.text}</button>)}
          </div>
        )}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={step} className="ask" initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30, transition: { duration: .14 } }} transition={{ type: "spring", stiffness: 260, damping: 28 }}>
            <h1 ref={top} tabIndex={-1}>{QUESTIONS[step]}</h1>

            {step === 0 && (
              <div className="kinds">
                {SERVICE_TYPES.map((s) => (
                  <button key={s.value} type="button" aria-pressed={form.serviceType === s.value} data-testid={`service-card-${s.value}`}
                    onClick={() => { set({ serviceType: s.value }); go(1); }}>
                    <img src={s.art} alt="" /><span>{s.label}</span>
                  </button>
                ))}
              </div>
            )}

            {step === 1 && (
              <>
                <div className="days" role="group" aria-label="اليوم">
                  {days.map((d) => {
                    const v = iso(d);
                    return (
                      <button key={v} type="button" aria-pressed={form.consultationDate === v} data-testid={`calendar-day-${v}`}
                        onClick={() => set({ consultationDate: v, consultationTime: slots(d).includes(form.consultationTime) ? form.consultationTime : "" })}>
                        <small>{DAYS[d.getDay()]}</small><b>{d.getDate()}</b><small>{MONTHS[d.getMonth()]}</small>
                      </button>
                    );
                  })}
                </div>
                {day && (
                  <motion.div className="times" role="group" aria-label="الساعة" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}>
                    {slots(day).map((t) => (
                      <button key={t} type="button" aria-pressed={form.consultationTime === t} data-testid={`timeslot-${t}`} onClick={() => set({ consultationTime: t })}>{hour(t)}</button>
                    ))}
                  </motion.div>
                )}
              </>
            )}

            {step === 2 && (
              <>
                <label>الاسم<input data-testid="input-consult-name" autoComplete="name" enterKeyHint="next" value={form.name} onChange={(e) => set({ name: e.target.value })} /></label>
                <label>اسم الشركة (اختياري)<input data-testid="input-consult-company" autoComplete="organization" enterKeyHint="next" value={form.companyName} onChange={(e) => set({ companyName: e.target.value })} /></label>
              </>
            )}

            {step === 3 && (
              <>
                <label>رقم الهاتف<input data-testid="input-consult-phone" type="tel" dir="ltr" autoComplete="tel" enterKeyHint="next" placeholder="07xxxxxxxx" value={form.phone} onChange={(e) => set({ phone: e.target.value })} /></label>
                <label>البريد الإلكتروني<input data-testid="input-consult-email" type="email" dir="ltr" autoComplete="email" enterKeyHint="next" placeholder="name@example.com" value={form.email} onChange={(e) => set({ email: e.target.value })} /></label>
              </>
            )}

            {step === 4 && (
              <label>الفكرة باختصار (اختياري)<textarea data-testid="textarea-consult-message" rows={5} value={form.message} onChange={(e) => set({ message: e.target.value })} /></label>
            )}
          </motion.div>
        </AnimatePresence>

        {(step > 0 || form.serviceType) && (
          <div className="go">
            <p role="alert">{error}</p>
            <button type="submit" className="btn btn-blue" disabled={busy} data-testid={last ? "button-submit-consultation" : "button-next"}>
              {last ? (busy ? "جاري الإرسال…" : "احجز الاستشارة") : "التالي"}
              {last ? <Check className="w-5 h-5" aria-hidden="true" /> : <ArrowLeft className="w-5 h-5" aria-hidden="true" />}
            </button>
          </div>
        )}
      </form>
    </main>
  );
}
