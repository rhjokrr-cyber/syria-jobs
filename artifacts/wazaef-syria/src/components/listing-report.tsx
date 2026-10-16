import { useState, type FormEvent } from "react";
import { useCreateListingReport } from "@workspace/api-client-react";
import type { ListingReportReason, ListingType } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Flag, ShieldCheck } from "lucide-react";

const reasons: { value: ListingReportReason; label: string }[] = [
  { value: "fraud", label: "احتيال" },
  { value: "money_request", label: "طلب مال" },
  { value: "abusive_content", label: "محتوى مسيء" },
  { value: "incorrect_information", label: "معلومات خاطئة" },
  { value: "duplicate", label: "مكرر" },
];

export function ListingReport({ listingType, listingId }: { listingType: ListingType; listingId: number }) {
  const report = useCreateListingReport();
  const [reason, setReason] = useState<ListingReportReason | "">("");
  const [message, setMessage] = useState("");
  const [duplicate, setDuplicate] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!reason) return;
    setMessage("");
    setDuplicate(false);
    try {
      const result = await report.mutateAsync({ data: { listingType, listingId, reason } });
      if (result.reportCount === 0) {
        setDuplicate(true);
        setMessage("سبق أن أبلغت عن هذا الإعلان. شكراً لمساعدتنا في مراجعته.");
      } else {
        setMessage("وصل بلاغك إلى فريق المراجعة. شكراً لمساهمتك في الحفاظ على أمان المنصة.");
      }
      setReason("");
    } catch {
      setMessage("تعذّر إرسال البلاغ الآن. تحقق من اتصالك وحاول مرة أخرى.");
    }
  };
  return <section className="rounded-2xl border border-border bg-card p-5" aria-labelledby={`report-heading-${listingType}-${listingId}`}>
    <div className="flex items-start gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary"><Flag size={18}/></span>
      <div><h2 id={`report-heading-${listingType}-${listingId}`} className="font-bold">الإبلاغ عن إعلان</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">يساعدنا بلاغك على مراجعة المحتوى واتخاذ الإجراء المناسب.</p></div>
    </div>
    <form onSubmit={submit} className="mt-4 space-y-3">
      <label htmlFor={`report-reason-${listingType}-${listingId}`} className="block text-sm font-semibold">سبب الإبلاغ</label>
      <select id={`report-reason-${listingType}-${listingId}`} data-testid={`select-report-reason-${listingType}-${listingId}`} className="w-full rounded-xl border border-input bg-card px-3 py-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" value={reason} onChange={event => setReason(event.target.value as ListingReportReason)} required>
        <option value="">اختر سبباً</option>{reasons.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
      </select>
      <Button type="submit" data-testid={`button-report-listing-${listingType}-${listingId}`} disabled={!reason || report.isPending} variant="outline" className="w-full rounded-xl">
        {report.isPending ? "جارٍ إرسال البلاغ…" : <><Flag size={15} className="ml-2"/>إبلاغ عن إعلان</>}
      </Button>
      {message && <p role="status" data-testid={`status-report-${listingType}-${listingId}`} className={`flex items-start gap-2 rounded-xl p-3 text-sm leading-6 ${duplicate ? "bg-accent text-accent-foreground" : report.isError ? "bg-destructive/5 text-destructive" : "bg-primary/5 text-primary"}`}>
        {duplicate || report.isError ? <AlertTriangle size={16} className="mt-1 shrink-0"/> : <ShieldCheck size={16} className="mt-1 shrink-0"/>}{message}
      </p>}
    </form>
  </section>;
}
