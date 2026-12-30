import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { BellRing, Check, ExternalLink, Loader2, Send } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const URL = "/api/admin/booking-alerts";
interface Alerts { bot: string | null; link: string | null; chats: { id: number; name: string }[]; emails: string[] }

/** Where new bookings are announced, and the three steps that link Telegram. */
export default function BookingAlerts() {
  const { toast } = useToast();
  const { data } = useQuery<Alerts>({ queryKey: [URL] });
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState("");
  const save = (d: unknown) => queryClient.setQueryData([URL], d);
  const fail = (e: Error) => toast({ title: e.message, variant: "destructive" });

  const connect = useMutation({ mutationFn: () => apiRequest("POST", `${URL}/telegram`, { token }), onSuccess: (d) => { save(d); setToken(""); }, onError: fail });
  const unlink = useMutation({ mutationFn: () => apiRequest("DELETE", `${URL}/telegram`), onSuccess: (d) => { save(d); setOpen(false); }, onError: fail });
  const test = useMutation({
    mutationFn: () => apiRequest("POST", `${URL}/test`) as Promise<{ via: string }>,
    onSuccess: (d) => toast({ title: d.via === "telegram" ? "وصلت التجربة على تيليجرام" : "أُرسلت التجربة على الإيميل" }), onError: fail,
  });

  const chats = data?.chats ?? [];
  const waiting = !!data?.bot && (open || !chats.length);
  useEffect(() => {
    if (!waiting) return;
    const known = chats.length;
    let busy = false;
    const timer = setInterval(async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const next = await apiRequest("POST", `${URL}/check`) as Alerts;
        save(next);
        if (next.chats.length > known) { setOpen(false); toast({ title: "تم الربط، الحجوزات رح توصلك على تيليجرام" }); }
      } catch { /* the next round tries again */ } finally { busy = false; }
    }, 3000);
    return () => clearInterval(timer);
  }, [waiting, chats.length]);

  if (!data) return null;
  const linked = chats.length > 0;
  const step = "flex gap-3 items-start text-sm leading-7";
  const num = "shrink-0 w-7 h-7 rounded-full bg-primary/10 text-primary grid place-items-center text-xs font-bold";

  return (
    <section className="rounded-xl border bg-card p-5 space-y-4" data-testid="booking-alerts">
      <div className="flex flex-wrap items-center gap-3">
        <span className={`w-10 h-10 shrink-0 rounded-lg grid place-items-center ${linked ? "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400" : "bg-primary/10 text-primary"}`}>
          {linked ? <Check className="w-5 h-5" /> : <BellRing className="w-5 h-5" />}
        </span>
        <div className="flex-1 min-w-[200px]">
          <h2 className="font-semibold">إشعار الحجوزات الجديدة</h2>
          <p className="text-sm text-muted-foreground break-words" data-testid="alerts-status">
            {linked ? `كل حجز بيوصل على تيليجرام: ${chats.map((c) => c.name).join("، ")}`
              : data.emails.length ? <>كل حجز بيوصل على الإيميل: <bdi>{data.emails.join("، ")}</bdi></>
              : "الإشعارات غير مفعّلة بعد، اربط تيليجرام ليوصلك كل حجز فوراً"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(linked || data.emails.length > 0) && (
            <Button size="sm" variant="outline" onClick={() => test.mutate()} disabled={test.isPending} data-testid="alerts-test">{test.isPending ? "جاري الإرسال..." : "إرسال تجربة"}</Button>
          )}
          {!data.bot && !open && <Button size="sm" onClick={() => setOpen(true)} className="gap-1.5" data-testid="alerts-open"><Send className="w-3.5 h-3.5" />ربط تيليجرام</Button>}
          {linked && !open && <Button size="sm" variant="outline" onClick={() => setOpen(true)}>إضافة شخص</Button>}
          {data.bot && <Button size="sm" variant="ghost" className="text-red-600" disabled={unlink.isPending} data-testid="alerts-unlink"
            onClick={() => { if (!linked || confirm("فصل تيليجرام؟ الإشعارات سترجع على الإيميل.")) unlink.mutate(); }}>فصل</Button>}
        </div>
      </div>

      {open && !data.bot && (
        <form className="border-t pt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); connect.mutate(); }}>
          <div className={step}><span className={num}>1</span><p>افتح <a href="https://t.me/BotFather" target="_blank" rel="noreferrer" className="text-primary font-medium underline">BotFather</a> على تيليجرام وابعث <bdi dir="ltr" className="font-mono">/newbot</bdi>، واختار اسم للبوت، وبعدها اسم مستخدم بالإنجليزي آخره <bdi dir="ltr" className="font-mono">bot</bdi>.</p></div>
          <div className={step}><span className={num}>2</span><p>بيبعثلك رسالة فيها رمز طويل. انسخه والصقه هون. الرمز سري، لا تشاركه مع حدا.</p></div>
          <div className="flex flex-col sm:flex-row gap-2">
            <Input dir="ltr" type="password" autoComplete="off" aria-label="رمز البوت" placeholder="123456789:AA..." value={token} onChange={(e) => setToken(e.target.value)} data-testid="alerts-token" />
            <Button type="submit" disabled={!token.trim() || connect.isPending} data-testid="alerts-connect">{connect.isPending ? "جاري الربط..." : "ربط"}</Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>إلغاء</Button>
          </div>
        </form>
      )}

      {waiting && data.link && (
        <div className="border-t pt-4 space-y-3">
          <div className={step}><span className={num}>{linked ? "+" : 3}</span><p>{linked ? "ابعث هذا الرابط للشخص الجديد، ويضغط Start (بدء). الرابط بيشتغل مرة وحدة." : "افتح البوت واضغط Start (بدء)، وارجع لهون."}</p></div>
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild className="gap-1.5"><a href={data.link} target="_blank" rel="noreferrer" data-testid="alerts-link"><ExternalLink className="w-4 h-4" />افتح البوت</a></Button>
            {linked && <Button variant="outline" onClick={() => navigator.clipboard.writeText(data.link!).then(() => toast({ title: "تم نسخ الرابط" }))}>نسخ الرابط</Button>}
            <span className="text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />بانتظار الضغط على Start</span>
            {linked && <Button variant="ghost" onClick={() => setOpen(false)}>إغلاق</Button>}
          </div>
        </div>
      )}
    </section>
  );
}
