import { useMemo } from "react";
import { Link } from "wouter";
import { getGetJobQueryKey, useGetJob } from "@workspace/api-client-react";
import type { Job } from "@workspace/api-client-react";
import { Bookmark, BriefcaseBusiness, MapPin, Clock3, ArrowUpLeft, Trash2, AlertCircle } from "lucide-react";
import { Layout } from "@/components/layout";
import { useSavedJobs } from "@/hooks/use-saved-jobs";
import { expiryLabel } from "@/lib/listing-expiry";

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "تاريخ غير متاح"
    : new Intl.DateTimeFormat("ar-SY", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

function SavedJobRow({ jobId, onRemove }: { jobId: number; onRemove: (id: number) => void }) {
  const { data, isLoading, isError, refetch } = useGetJob(jobId, {
    query: { queryKey: getGetJobQueryKey(jobId), enabled: jobId > 0, retry: false },
  });
  const job = data;

  if (isLoading) {
    return (
      <article className="animate-pulse rounded-2xl border border-border bg-card p-5" aria-label="جارٍ تحميل الإعلان">
        <div className="h-5 w-2/3 rounded bg-muted" />
        <div className="mt-4 h-4 w-1/3 rounded bg-muted" />
        <div className="mt-6 h-3 w-full rounded bg-muted" />
      </article>
    );
  }

  if (isError || !job) {
    return (
      <article className="flex flex-col gap-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 shrink-0 text-amber-800" size={19} aria-hidden="true" />
          <div>
            <h2 className="font-bold text-foreground">تعذّر العثور على هذا الإعلان</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              ربما انتهت صلاحيته أو حُذف. يمكنك المحاولة مجدداً أو إزالته من المحفوظات.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={() => void refetch()} className="rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold hover:border-primary/40" data-testid={`button-retry-saved-${jobId}`}>
            إعادة المحاولة
          </button>
          <button type="button" onClick={() => onRemove(jobId)} className="rounded-xl px-4 py-2 text-sm font-semibold text-destructive hover:bg-destructive/5" data-testid={`button-remove-missing-${jobId}`}>
            إزالة
          </button>
        </div>
      </article>
    );
  }

  const expired = new Date(job.expiresAt).getTime() <= Date.now();
  return <JobCard job={job} expired={expired} onRemove={onRemove} />;
}

function JobCard({ job, expired, onRemove }: { job: Job; expired: boolean; onRemove: (id: number) => void }) {
  return (
    <article className={`relative overflow-hidden rounded-2xl border bg-card p-5 shadow-sm transition-colors sm:p-6 ${expired || job.isHidden ? "border-border/80 opacity-80" : "border-card-border hover:border-primary/35"}`} data-testid={`card-saved-job-${job.id}`}>
      <div className="absolute inset-y-0 right-0 w-1 bg-primary/70" aria-hidden="true" />
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {job.category && <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">{job.category}</span>}
            {expired && <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">انتهت الصلاحية</span>}
            {!expired && job.isHidden && <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">غير متاح حالياً</span>}
          </div>
          <h2 className="truncate text-xl font-bold tracking-tight text-foreground sm:text-2xl">{job.title}</h2>
          <p className="mt-2 line-clamp-2 text-sm leading-7 text-muted-foreground">{job.description}</p>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-2"><MapPin size={15} className="text-primary" aria-hidden="true" />{job.provinceName}، {job.districtName}</span>
            <span className="inline-flex items-center gap-2"><Clock3 size={15} aria-hidden="true" />نُشر في {dateLabel(job.createdAt)}</span>
          </div>
          <p className="mt-3 text-xs font-semibold text-muted-foreground">{expired ? "انتهت الصلاحية" : expiryLabel(job.expiresAt)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link href={`/job/${job.id}`} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground transition hover:opacity-90" data-testid={`link-saved-detail-${job.id}`}>
            تفاصيل الإعلان <ArrowUpLeft size={16} aria-hidden="true" />
          </Link>
          <button type="button" onClick={() => onRemove(job.id)} aria-label={`إزالة ${job.title} من المحفوظات`} title="إزالة من المحفوظات" className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border text-muted-foreground transition hover:border-destructive/30 hover:bg-destructive/5 hover:text-destructive" data-testid={`button-remove-saved-${job.id}`}>
            <Trash2 size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}

export default function SavedJobs() {
  const { savedIds, storageReady, removeSavedJob, clearSavedJobs } = useSavedJobs();
  const countLabel = useMemo(() => new Intl.NumberFormat("ar-SY").format(savedIds.length), [savedIds.length]);

  return (
    <Layout>
      <section dir="rtl" className="min-h-[70dvh] bg-background">
        <div className="mx-auto max-w-5xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
          <div className="relative mb-8 overflow-hidden rounded-[1.75rem] border border-primary/10 bg-gradient-to-l from-secondary/70 via-card to-card p-6 sm:p-9">
            <div className="absolute -left-8 -top-10 h-40 w-40 rounded-full border-[22px] border-primary/[.045]" aria-hidden="true" />
            <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/15 bg-card/75 px-3 py-1.5 text-xs font-bold text-primary">
                  <Bookmark size={14} aria-hidden="true" /> محفوظات هذا المتصفح
                </div>
                <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">وظائف حفظتها</h1>
                <p className="mt-3 max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">إعلاناتك المحفوظة تبقى على هذا الجهاز فقط. نتحقق من تفاصيل كل إعلان عند فتح الصفحة.</p>
              </div>
              <div className="flex items-center justify-between gap-4 rounded-2xl border border-border/80 bg-card/80 px-4 py-3 sm:min-w-36">
                <span className="text-sm text-muted-foreground">عدد الإعلانات</span>
                <strong className="font-mono text-2xl font-bold text-primary" data-testid="text-saved-count">{storageReady ? countLabel : "—"}</strong>
              </div>
            </div>
          </div>

          {!storageReady ? (
            <div className="space-y-3" aria-label="جارٍ تجهيز المحفوظات">
              {[0, 1, 2].map((item) => <div key={item} className="h-32 animate-pulse rounded-2xl border border-border bg-card" />)}
            </div>
          ) : savedIds.length === 0 ? (
            <div className="rounded-[1.75rem] border border-dashed border-primary/25 bg-card/60 px-6 py-14 text-center sm:py-20" data-testid="empty-saved-jobs">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-primary"><BriefcaseBusiness size={25} aria-hidden="true" /></span>
              <h2 className="mt-5 text-xl font-bold">لا توجد وظائف محفوظة بعد</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted-foreground">عندما تحفظ إعلاناً، ستجده هنا لتعود إليه بسهولة. الإعلانات المحفوظة لا تُرسل إلى الخادم.</p>
              <Link href="/jobs" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground transition hover:opacity-90" data-testid="link-browse-jobs">
                تصفح الوظائف <ArrowUpLeft size={16} aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-4 flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-muted-foreground">تظهر الإعلانات الأحدث التي حفظتها أولاً</p>
                {savedIds.length > 1 && <button type="button" onClick={clearSavedJobs} className="rounded-lg px-3 py-2 text-sm font-semibold text-muted-foreground transition hover:bg-muted hover:text-destructive" data-testid="button-clear-saved">مسح المحفوظات</button>}
              </div>
              <div className="space-y-3">
                {[...savedIds].reverse().map((id) => <SavedJobRow key={id} jobId={id} onRemove={removeSavedJob} />)}
              </div>
            </>
          )}
        </div>
      </section>
    </Layout>
  );
}
