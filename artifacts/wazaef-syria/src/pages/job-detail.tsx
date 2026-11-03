import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation, useParams } from "wouter";
import {
  getGetJobQueryKey,
  getGetJobStatsQueryKey,
  getListAdminJobsQueryKey,
  getListJobsQueryKey,
  getListRecentJobsQueryKey,
  useDeleteJob,
  useGetJob,
  useListProvinces,
  useUpdateJob,
} from "@workspace/api-client-react";
import type { JobUpdate } from "@workspace/api-client-react";
import type { ListingCategory } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { ListingSafetyNotice } from "@/components/listing-safety-notice";
import { ArrowRight, BriefcaseBusiness, CalendarDays, Check, ChevronRight, FileText, LockKeyhole, MapPin, Pencil, Phone, ShieldCheck, Trash2, X } from "lucide-react";
import { ListingShareButton } from "@/components/listing-share-button";
import { SaveJobButton } from "@/components/save-job-button";
import { LISTING_CATEGORIES } from "@/lib/listing-categories";
import { expiryLabel } from "@/lib/listing-expiry";
import { normalizeSyrianMobileNumber } from "@/lib/syrian-phone";
import { useListingMeta } from "@/hooks/use-listing-meta";

const fieldClass = "w-full rounded-xl border border-input bg-card px-4 py-3 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15";
const labelClass = "mb-2 block text-sm font-bold";

export default function JobDetail() {
  const params = useParams();
  const id = Number.parseInt(params.id || "0", 10);
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const jobQuery = useGetJob(id, {
    query: {
      queryKey: getGetJobQueryKey(id),
      enabled: Number.isFinite(id) && id > 0,
      retry: false,
    },
  });
  const provincesQuery = useListProvinces();
  const deleteJob = useDeleteJob();
  const updateJob = useUpdateJob();
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [editError, setEditError] = useState("");
  const [draft, setDraft] = useState({ title: "", description: "", contact: "", whatsappNumber: "", category: "", provinceId: "", districtId: "", salary: "", jobType: "" });
  const currentJob = jobQuery.data;
  useListingMeta(
    currentJob?.title ?? "إعلان وظيفة",
    currentJob?.description ?? "فرصة عمل في سوريا.",
    `/job/${id}`,
  );

  const refreshJobData = async () => Promise.all([
    queryClient.invalidateQueries({ queryKey: getGetJobQueryKey(id) }),
    queryClient.invalidateQueries({ queryKey: getListAdminJobsQueryKey() }),
    queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() }),
    queryClient.invalidateQueries({ queryKey: getListRecentJobsQueryKey() }),
    queryClient.invalidateQueries({ queryKey: getGetJobStatsQueryKey() }),
  ]);

  const unlock = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPinError(/^\d{4}$/.test(pin) ? "" : "أدخل رمز الإدارة المكوّن من أربعة أرقام.");
    if (/^\d{4}$/.test(pin)) {
      setUnlocked(true);
      setPinError("");
    }
  };

  const beginEdit = () => {
    if (!jobQuery.data) return;
    const currentJob = jobQuery.data;
    setDraft({
      title: currentJob.title,
      description: currentJob.description,
      contact: currentJob.contact,
      whatsappNumber: currentJob.whatsappNumber ?? "",
      category: currentJob.category ?? "",
      provinceId: String(currentJob.provinceId),
      districtId: String(currentJob.districtId),
      salary: currentJob.salary ?? "",
      jobType: currentJob.jobType ?? "",
    });
    setEditError("");
    setEditing(true);
  };

  const submitEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (draft.title.trim().length < 5 || draft.description.trim().length < 20 || draft.contact.trim().length < 5 || !draft.districtId) {
      setEditError("راجع الحقول: العنوان ٥ أحرف على الأقل، والوصف ٢٠ حرفاً، ووسيلة تواصل ومنطقة.");
      return;
    }
    const normalizedWhatsapp = draft.whatsappNumber.trim()
      ? normalizeSyrianMobileNumber(draft.whatsappNumber)
      : null;
    if (draft.whatsappNumber.trim() && !normalizedWhatsapp) {
      setEditError("أدخل رقم واتساب سورياً صحيحاً أو اترك الحقل فارغاً.");
      return;
    }
    const data: JobUpdate = {
      title: draft.title.trim(),
      description: draft.description.trim(),
      contact: draft.contact.trim(),
      whatsappNumber: normalizedWhatsapp,
      districtId: Number(draft.districtId),
      salary: draft.salary.trim() || null,
      jobType: draft.jobType || null,
      category: draft.category ? draft.category as ListingCategory : null,
      pin,
    };
    try {
      await updateJob.mutateAsync({ id, data });
      await refreshJobData();
      setEditing(false);
      toast({ title: "تم تحديث الإعلان", description: "تم حفظ التعديلات بنجاح." });
    } catch {
      setEditError("لم نتمكن من حفظ التعديلات. تأكد من رمز الإدارة وحاول مجدداً.");
    }
  };

  const confirmDelete = async () => {
    try {
      await deleteJob.mutateAsync({ id, data: { pin } });
      await refreshJobData();
      toast({ title: "تم حذف الإعلان", description: "لم يعد الإعلان متاحاً على المنصة." });
      setLocation("/jobs");
    } catch {
      setPinError("تعذّر الحذف. تحقق من رمز الإدارة وحاول مرة أخرى.");
      setDeleting(false);
    }
  };

  if (jobQuery.isLoading) {
    return <Layout><div dir="rtl" className="mx-auto max-w-4xl space-y-5 px-4 py-12"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-6 w-1/3" /><Skeleton className="h-56 w-full rounded-2xl" /><Skeleton className="h-28 w-full rounded-2xl" /></div></Layout>;
  }

  if (jobQuery.isError || !jobQuery.data) {
    return <Layout><div dir="rtl" className="mx-auto max-w-3xl px-4 py-24 text-center"><div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-secondary text-primary"><BriefcaseBusiness /></div><h1 className="text-2xl font-bold">لم نعثر على هذه الوظيفة</h1><p className="mt-2 text-muted-foreground">قد يكون الإعلان قد حُذف أو لم يعد متاحاً.</p><Button className="mt-7 rounded-xl" onClick={() => setLocation("/jobs")} data-testid="button-back-to-jobs">العودة إلى الوظائف</Button></div></Layout>;
  }

  const job = jobQuery.data;
  const selectedProvince = provincesQuery.data?.find((province) => province.id === Number(draft.provinceId));
  const districts = selectedProvince?.districts ?? [];

  return (
    <Layout>
      <div dir="rtl" className="min-h-full bg-[linear-gradient(145deg,hsl(var(--background)),hsl(var(--secondary)/.35))] pb-14">
        <div className="border-b border-border bg-card/70">
          <div className="mx-auto flex max-w-5xl items-center px-4 py-4">
            <Button variant="ghost" className="gap-2 text-muted-foreground" onClick={() => setLocation("/jobs")} data-testid="button-return-jobs"><ChevronRight size={18} /> تصفح الوظائف</Button>
          </div>
        </div>
        <main className="mx-auto max-w-5xl px-4 py-8 md:py-12">
          <article className="overflow-hidden rounded-[1.75rem] border border-border bg-card shadow-[0_24px_70px_-44px_hsl(var(--foreground)/.25)]">
            <div className="border-b border-border bg-[linear-gradient(110deg,hsl(var(--primary)/.09),transparent_62%)] px-5 py-7 md:px-9 md:py-10">
              <div className="flex flex-wrap items-start justify-between gap-6">
                <div className="max-w-3xl">
                  <div className="mb-4 flex flex-wrap items-center gap-2">
                    {job.jobType && <Badge className="rounded-full bg-primary/10 px-3 text-primary hover:bg-primary/10">{job.jobType}</Badge>}
                    {job.category && <Badge variant="outline" className="rounded-full border-primary/20 text-primary">{job.category}</Badge>}
                    {job.isHidden && <Badge variant="outline" className="rounded-full border-amber-500/30 text-amber-700">إعلان مخفي</Badge>}
                  </div>
                  <h1 className="text-3xl font-bold leading-tight md:text-4xl" data-testid={`text-job-title-${job.id}`}>{job.title}</h1>
                  <div className="mt-5 flex flex-wrap gap-x-6 gap-y-3 text-sm text-muted-foreground">
                    <span className="flex items-center gap-2"><MapPin size={16} className="text-primary" />{job.provinceName}، {job.districtName}</span>
                    <span className="flex items-center gap-2"><CalendarDays size={16} className="text-primary" />نُشر في {new Intl.DateTimeFormat("ar-SY", { dateStyle: "long" }).format(new Date(job.createdAt))}</span>
                    <span className="flex items-center gap-2" data-testid={`text-job-expiry-${job.id}`}><CalendarDays size={16} className="text-primary" />{expiryLabel(job.expiresAt)}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {job.salary && <div className="rounded-2xl border border-primary/15 bg-card px-5 py-3 text-sm font-bold text-primary"><span className="mb-1 block text-[11px] font-medium text-muted-foreground">الراتب</span>{job.salary}</div>}
                  <ListingShareButton title={job.title} description={job.description} path={`/job/${job.id}`} />
                  <SaveJobButton jobId={job.id} title={job.title} />
                </div>
              </div>
            </div>

            {editing ? (
              <form onSubmit={submitEdit} className="space-y-5 p-5 md:p-9">
                <div className="flex items-center justify-between border-b border-border pb-4"><div><p className="text-xs font-bold tracking-widest text-primary">إدارة الإعلان</p><h2 className="mt-1 text-xl font-bold">تعديل تفاصيل الوظيفة</h2></div><Button type="button" variant="ghost" onClick={() => setEditing(false)} aria-label="إلغاء التعديل"><X size={19} /></Button></div>
                <div><label className={labelClass} htmlFor="edit-title">المسمى الوظيفي</label><input id="edit-title" data-testid="input-edit-title" className={fieldClass} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} required minLength={5} /></div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div><label className={labelClass} htmlFor="edit-province">المحافظة</label><select id="edit-province" data-testid="select-edit-province" className={fieldClass} value={draft.provinceId} onChange={(event) => setDraft({ ...draft, provinceId: event.target.value, districtId: "" })}><option value="">اختر المحافظة</option>{provincesQuery.data?.map((province) => <option key={province.id} value={province.id}>{province.name}</option>)}</select></div>
                  <div><label className={labelClass} htmlFor="edit-district">المنطقة</label><select id="edit-district" data-testid="select-edit-district" className={fieldClass} value={draft.districtId} onChange={(event) => setDraft({ ...draft, districtId: event.target.value })} required><option value="">اختر المنطقة</option>{districts.map((district) => <option key={district.id} value={district.id}>{district.name}</option>)}</select></div>
                </div>
                <div><label className={labelClass} htmlFor="edit-description">الوصف</label><textarea id="edit-description" data-testid="input-edit-description" className={`${fieldClass} min-h-36 leading-7`} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} required minLength={20} /></div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div><label className={labelClass} htmlFor="edit-job-type">نوع الدوام</label><select id="edit-job-type" data-testid="select-edit-job-type" className={fieldClass} value={draft.jobType} onChange={(event) => setDraft({ ...draft, jobType: event.target.value })}><option value="">غير محدد</option><option value="دوام كامل">دوام كامل</option><option value="دوام جزئي">دوام جزئي</option><option value="عمل عن بعد">عمل عن بعد</option><option value="عمل حر">عمل حر</option><option value="تدريب">تدريب</option></select></div>
                  <div><label className={labelClass} htmlFor="edit-salary">الراتب</label><input id="edit-salary" data-testid="input-edit-salary" className={fieldClass} value={draft.salary} onChange={(event) => setDraft({ ...draft, salary: event.target.value })} /></div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div><label className={labelClass} htmlFor="edit-category">التصنيف</label><select id="edit-category" data-testid="select-edit-category" className={fieldClass} value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })}><option value="">بدون تصنيف</option>{LISTING_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}</select></div>
                  <div><label className={labelClass} htmlFor="edit-whatsapp">رقم واتساب سورياً</label><input id="edit-whatsapp" data-testid="input-edit-whatsapp" type="tel" inputMode="tel" className={fieldClass} placeholder="09xxxxxxxx أو +9639xxxxxxxx" value={draft.whatsappNumber} onChange={(event) => setDraft({ ...draft, whatsappNumber: event.target.value })} /></div>
                </div>
                <div><label className={labelClass} htmlFor="edit-contact">معلومات التواصل</label><textarea id="edit-contact" data-testid="input-edit-contact" className={`${fieldClass} min-h-24 leading-7`} value={draft.contact} onChange={(event) => setDraft({ ...draft, contact: event.target.value })} required minLength={5} /></div>
                {editError && <p role="alert" data-testid="status-edit-error" className="rounded-xl bg-destructive/5 p-3 text-sm font-semibold text-destructive">{editError}</p>}
                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between"><Button type="button" variant="ghost" className="rounded-xl text-muted-foreground" onClick={() => { setEditing(false); setUnlocked(false); setPin(""); }} data-testid="button-change-management-pin">إعادة إدخال الرمز</Button><div className="flex gap-2"><Button type="button" variant="outline" className="rounded-xl" onClick={() => setEditing(false)} data-testid="button-cancel-edit">إلغاء</Button><Button type="submit" className="rounded-xl" disabled={updateJob.isPending} data-testid="button-save-edit">{updateJob.isPending ? "جارٍ الحفظ…" : <><Check size={16} className="ml-2" />حفظ التعديلات</>}</Button></div></div>
              </form>
            ) : (
              <div className="grid gap-8 p-5 md:grid-cols-[minmax(0,1fr)_280px] md:p-9">
                <div className="space-y-8">
                  <section>
                    <h2 className="mb-4 flex items-center gap-2 text-lg font-bold"><FileText size={19} className="text-primary" />عن الوظيفة</h2>
                    <p className="whitespace-pre-wrap text-[15px] leading-8 text-foreground/85">{job.description}</p>
                  </section>
                  <section className="rounded-2xl border border-border bg-secondary/40 p-5 md:p-6">
                    <h2 className="mb-3 flex items-center gap-2 font-bold"><Phone size={18} className="text-primary" />التقديم والتواصل</h2>
                    <p className="whitespace-pre-wrap text-sm leading-7 text-foreground/80">{job.contact}</p>
                    {job.whatsappNumber && <a href={`https://wa.me/${job.whatsappNumber}`} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center justify-center rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#1ebe5d]" data-testid="link-job-whatsapp">تواصل عبر واتساب</a>}
                  </section>
                </div>
                <aside className="space-y-4">
                  <div className="rounded-2xl border border-primary/15 bg-primary/[.045] p-5">
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><ShieldCheck size={20} /></div>
                    <h2 className="font-bold">هل نشرت هذا الإعلان؟</h2>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">أدخل رمز PIN الذي اخترته عند النشر لإدارة الإعلان بأمان.</p>
                    {!unlocked ? (
                      <form onSubmit={unlock} className="mt-4 space-y-3">
                        <label className="sr-only" htmlFor="management-pin">رمز إدارة الوظيفة</label>
                        <input id="management-pin" data-testid="input-management-pin" type="password" inputMode="numeric" autoComplete="current-password" pattern="[0-9]{4}" maxLength={4} className={`${fieldClass} text-center text-xl tracking-[.45em]`} placeholder="••••" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 4))} />
                        {pinError && <p role="alert" data-testid="status-pin-error" className="text-xs font-semibold text-destructive">{pinError}</p>}
                        <Button type="submit" className="w-full rounded-xl" data-testid="button-unlock-job"><LockKeyhole size={15} className="ml-2" />إدارة الإعلان</Button>
                      </form>
                    ) : (
                      <div className="mt-4 space-y-2">
                        <p className="mb-3 text-xs leading-5 text-primary">سيُتحقق من الرمز عند حفظ التعديلات أو تنفيذ الحذف.</p>
                        <Button className="w-full rounded-xl" variant="outline" onClick={beginEdit} data-testid="button-edit-job"><Pencil size={15} className="ml-2" />تعديل الإعلان</Button>
                        {!deleting ? <Button className="w-full rounded-xl text-destructive hover:bg-destructive/5 hover:text-destructive" variant="ghost" onClick={() => setDeleting(true)} data-testid="button-delete-job"><Trash2 size={15} className="ml-2" />حذف الإعلان</Button> : (
                          <div className="mt-3 rounded-xl border border-destructive/20 bg-destructive/[.04] p-3">
                            <p className="text-sm font-semibold text-destructive">هل تريد حذف الإعلان نهائياً؟</p>
                            <div className="mt-3 flex gap-2"><Button size="sm" variant="outline" className="flex-1 rounded-lg" onClick={() => setDeleting(false)} data-testid="button-cancel-delete">إلغاء</Button><Button size="sm" variant="destructive" className="flex-1 rounded-lg" disabled={deleteJob.isPending} onClick={confirmDelete} data-testid="button-confirm-delete">{deleteJob.isPending ? "جارٍ الحذف…" : "نعم، احذف"}</Button></div>
                          </div>
                        )}
                        {pinError && <p role="alert" className="mt-2 text-xs font-semibold text-destructive">{pinError}</p>}
                        <button type="button" className="mt-2 w-full text-center text-xs font-semibold text-muted-foreground underline underline-offset-4" onClick={() => { setUnlocked(false); setPin(""); setPinError(""); }} data-testid="button-reenter-management-pin">إعادة إدخال الرمز</button>
                      </div>
                    )}
                  </div>
                  <div className="rounded-2xl border border-border bg-card p-5 text-sm leading-6 text-muted-foreground"><p className="font-bold text-foreground">احتفظ برمزك</p><p className="mt-2">لا تشارك رمز PIN مع المتقدمين. إدارة الإعلان متاحة فقط لمن يعرف الرمز.</p></div>
                </aside>
              </div>
            )}
          </article>
          <ListingSafetyNotice listingType="job" listingId={job.id} />
          <div className="mt-6 flex items-center justify-between px-1 text-xs text-muted-foreground"><span>وظائف سوريا — فرص أقرب إليك</span><button type="button" className="font-semibold text-primary underline-offset-4 hover:underline" onClick={() => setLocation("/jobs")} data-testid="link-more-jobs">استكشف فرصاً أخرى <ArrowRight className="mr-1 inline h-3 w-3 rotate-180" /></button></div>
        </main>
      </div>
    </Layout>
  );
}
