import { useState } from "react";
import type { FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getGetJobQueryKey,
  getGetJobSeekerQueryKey,
  getListJobSeekersQueryKey,
  getListJobsQueryKey,
  getListMyListingsQueryKey,
  useDeleteJob,
  useDeleteJobSeeker,
  useListMyListings,
  useRenewJob,
  useRenewJobSeeker,
} from "@workspace/api-client-react";
import type { MyListing } from "@workspace/api-client-react";
import { AlertCircle, BriefcaseBusiness, CalendarDays, CheckCircle2, Clock3, LockKeyhole, MapPin, RotateCw, Trash2, UserRoundSearch, X } from "lucide-react";
import { Layout } from "@/components/layout";
import { expiryLabel } from "@/lib/listing-expiry";

type ManageAction = "delete" | "renew";
type ManageTarget = { listing: MyListing; action: ManageAction } | null;

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "تاريخ غير متاح"
    : new Intl.DateTimeFormat("ar-SY", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

function isExpired(value: string) {
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) && timestamp <= Date.now();
}

function ListingCard({ listing, onManage }: { listing: MyListing; onManage: (listing: MyListing, action: ManageAction) => void }) {
  const expired = isExpired(listing.expiresAt);
  const seeker = listing.listingType === "job_seeker";
  return (
    <article className="rounded-2xl border border-card-border bg-card p-5 shadow-sm transition hover:border-primary/25 sm:p-6" data-testid={`card-my-listing-${listing.listingType}-${listing.id}`}>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-4">
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${seeker ? "bg-secondary text-primary" : "bg-primary/10 text-primary"}`}>
            {seeker ? <UserRoundSearch size={22} aria-hidden="true" /> : <BriefcaseBusiness size={22} aria-hidden="true" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">{seeker ? "باحث عن عمل" : "إعلان وظيفة"}</span>
              {listing.category && <span className="rounded-full bg-secondary/80 px-3 py-1 text-xs font-semibold text-secondary-foreground">{listing.category}</span>}
              {listing.isHidden && <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">موقوف مؤقتاً</span>}
            </div>
            <h2 className="break-words text-xl font-bold tracking-tight text-foreground">{listing.title}</h2>
            {listing.subtitle && <p className="mt-1 break-words text-sm leading-6 text-muted-foreground">{listing.subtitle}</p>}
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2"><MapPin size={15} className="text-primary" aria-hidden="true" />{listing.provinceName}، {listing.districtName}</span>
              <span className="inline-flex items-center gap-2"><CalendarDays size={15} aria-hidden="true" />نُشر {formatDate(listing.createdAt)}</span>
              <span className={`inline-flex items-center gap-2 ${expired ? "font-semibold text-amber-800" : ""}`}><Clock3 size={15} aria-hidden="true" />{expired ? "انتهت الصلاحية" : expiryLabel(listing.expiresAt)}</span>
            </div>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
          <button type="button" onClick={() => onManage(listing, "renew")} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-primary/25 bg-primary/[.045] px-3.5 text-sm font-bold text-primary transition hover:bg-primary/10" data-testid={`button-renew-${listing.listingType}-${listing.id}`}>
            <RotateCw size={16} aria-hidden="true" /> تجديد 30 يوماً
          </button>
          <button type="button" onClick={() => onManage(listing, "delete")} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border px-3.5 text-sm font-semibold text-muted-foreground transition hover:border-destructive/25 hover:bg-destructive/5 hover:text-destructive" data-testid={`button-delete-${listing.listingType}-${listing.id}`}>
            <Trash2 size={16} aria-hidden="true" /> حذف
          </button>
        </div>
      </div>
    </article>
  );
}

export default function MyListings() {
  const queryClient = useQueryClient();
  const listingsQuery = useListMyListings({ query: { queryKey: getListMyListingsQueryKey(), refetchOnMount: "always" } });
  const deleteJob = useDeleteJob();
  const renewJob = useRenewJob();
  const deleteJobSeeker = useDeleteJobSeeker();
  const renewJobSeeker = useRenewJobSeeker();
  const [target, setTarget] = useState<ManageTarget>(null);
  const [pin, setPin] = useState("");
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const pending = deleteJob.isPending || renewJob.isPending || deleteJobSeeker.isPending || renewJobSeeker.isPending;
  const listings = listingsQuery.data?.listings ?? [];

  const openManage = (listing: MyListing, action: ManageAction) => {
    setTarget({ listing, action });
    setPin("");
    setFormError("");
    setSuccessMessage("");
  };

  const closeManage = () => {
    if (pending) return;
    setTarget(null);
    setPin("");
    setFormError("");
  };

  const submitManage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!target) return;
    if (!/^\d{4}$/.test(pin)) {
      setFormError("أدخل رمز الإدارة المكوّن من أربعة أرقام.");
      return;
    }
    const { listing, action } = target;
    setFormError("");
    try {
      if (listing.listingType === "job") {
        if (action === "delete") await deleteJob.mutateAsync({ id: listing.id, data: { pin } });
        else await renewJob.mutateAsync({ id: listing.id, data: { pin } });
        await queryClient.invalidateQueries({ queryKey: getGetJobQueryKey(listing.id) });
      } else {
        if (action === "delete") await deleteJobSeeker.mutateAsync({ id: listing.id, data: { pin } });
        else await renewJobSeeker.mutateAsync({ id: listing.id, data: { pin } });
        await queryClient.invalidateQueries({ queryKey: getGetJobSeekerQueryKey(listing.id) });
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getListMyListingsQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getListJobSeekersQueryKey() }),
      ]);
      setPin("");
      setTarget(null);
      setSuccessMessage(action === "delete" ? "تم حذف الإعلان." : "تم تجديد الإعلان لمدة 30 يوماً.");
    } catch {
      setFormError("تعذّر تنفيذ الطلب. تحقق من الرمز وحاول مجدداً.");
    }
  };

  return (
    <Layout>
      <section dir="rtl" className="min-h-[70dvh] bg-background">
        <div className="mx-auto max-w-5xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
          <header className="relative mb-8 overflow-hidden rounded-[1.75rem] border border-primary/10 bg-gradient-to-l from-secondary/75 via-card to-card p-6 sm:p-9">
            <div className="absolute -left-9 -top-10 h-44 w-44 rounded-full border-[24px] border-primary/[.045]" aria-hidden="true" />
            <div className="relative max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-card/75 px-3 py-1.5 text-xs font-bold text-primary"><LockKeyhole size={14} aria-hidden="true" /> إدارة آمنة برمزك</span>
              <h1 className="mt-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">إعلاناتي</h1>
              <p className="mt-3 text-sm leading-7 text-muted-foreground sm:text-base">تابع إعلانات الوظائف وملفات الباحثين عن عمل المنشورة من هذا المتصفح. تحتاج إلى رمز الإدارة لتجديد الإعلان أو حذفه.</p>
            </div>
          </header>

          {successMessage && <div role="status" className="mb-5 flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/[.06] px-4 py-3 text-sm font-semibold text-primary" data-testid="status-listing-action"><CheckCircle2 size={18} aria-hidden="true" />{successMessage}</div>}

          {listingsQuery.isLoading ? (
            <div className="space-y-3" aria-label="جارٍ تحميل إعلاناتك">
              {[0, 1, 2].map((item) => <div key={item} className="h-36 animate-pulse rounded-2xl border border-border bg-card" />)}
            </div>
          ) : listingsQuery.isError ? (
            <div role="alert" className="rounded-2xl border border-destructive/20 bg-destructive/[.035] p-6 text-center" data-testid="error-my-listings">
              <AlertCircle className="mx-auto text-destructive" size={24} aria-hidden="true" />
              <h2 className="mt-3 font-bold">لم نتمكن من تحميل إعلاناتك</h2>
              <p className="mt-1 text-sm text-muted-foreground">تحقق من اتصالك ثم أعد المحاولة.</p>
              <button type="button" onClick={() => void listingsQuery.refetch()} className="mt-4 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground" data-testid="button-retry-my-listings">إعادة المحاولة</button>
            </div>
          ) : listings.length === 0 ? (
            <div className="rounded-[1.75rem] border border-dashed border-primary/25 bg-card/60 px-6 py-14 text-center sm:py-20" data-testid="empty-my-listings">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-primary"><BriefcaseBusiness size={25} aria-hidden="true" /></span>
              <h2 className="mt-5 text-xl font-bold">لا توجد إعلانات مرتبطة بهذا المتصفح</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted-foreground">الإعلانات التي تنشرها من هنا ستظهر في هذه الصفحة لتتمكن من متابعتها وإدارتها برمزك.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {listings.map((listing) => <ListingCard key={`${listing.listingType}-${listing.id}`} listing={listing} onManage={openManage} />)}
            </div>
          )}
        </div>
      </section>

      {target && (
        <div dir="rtl" className="fixed inset-0 z-[100] flex items-end justify-center bg-foreground/35 p-3 backdrop-blur-[2px] sm:items-center sm:p-5" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeManage(); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="manage-listing-title" className="w-full max-w-md rounded-[1.5rem] border border-border bg-card p-5 shadow-2xl sm:p-6" data-testid="dialog-manage-listing">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">{target.action === "delete" ? <Trash2 size={19} aria-hidden="true" /> : <RotateCw size={19} aria-hidden="true" />}</span>
                <h2 id="manage-listing-title" className="mt-3 text-xl font-bold">{target.action === "delete" ? "تأكيد حذف الإعلان" : "تجديد الإعلان"}</h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">{target.action === "delete" ? "سيتم حذف الإعلان نهائياً بعد التحقق من رمز الإدارة." : "سيتم تمديد صلاحية الإعلان لمدة 30 يوماً بعد التحقق من رمز الإدارة."}</p>
              </div>
              <button type="button" onClick={closeManage} disabled={pending} aria-label="إغلاق" className="rounded-lg p-2 text-muted-foreground transition hover:bg-muted disabled:opacity-50" data-testid="button-close-manage"><X size={18} aria-hidden="true" /></button>
            </div>
            <div className="mt-4 rounded-xl bg-muted/55 px-4 py-3">
              <p className="line-clamp-2 font-semibold">{target.listing.title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{target.listing.provinceName}، {target.listing.districtName}</p>
            </div>
            <form onSubmit={submitManage} className="mt-5 space-y-4">
              <label htmlFor="listing-pin" className="block text-sm font-semibold">رمز الإدارة</label>
              <input
                id="listing-pin"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                pattern="[0-9]{4}"
                maxLength={4}
                value={pin}
                onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 4))}
                aria-describedby="pin-hint"
                aria-invalid={Boolean(formError)}
                className="h-12 w-full rounded-xl border border-input bg-background px-4 text-center font-mono text-lg tracking-[.5em] outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                placeholder="••••"
                data-testid="input-listing-pin"
              />
              <p id="pin-hint" className="text-xs leading-5 text-muted-foreground">أدخل الرمز الذي اخترته عند نشر الإعلان. لن يُعرض أو يُحفظ في هذه الصفحة.</p>
              {formError && <p role="alert" className="rounded-lg bg-destructive/[.06] px-3 py-2 text-sm font-medium text-destructive" data-testid="error-listing-action">{formError}</p>}
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={closeManage} disabled={pending} className="flex-1 rounded-xl border border-border px-4 py-3 text-sm font-semibold text-muted-foreground hover:bg-muted disabled:opacity-50" data-testid="button-cancel-manage">إلغاء</button>
                <button type="submit" disabled={pending || pin.length !== 4} className={`flex-1 rounded-xl px-4 py-3 text-sm font-bold text-primary-foreground transition disabled:cursor-not-allowed disabled:opacity-55 ${target.action === "delete" ? "bg-destructive hover:bg-destructive/90" : "bg-primary hover:bg-primary/90"}`} data-testid="button-confirm-manage">
                  {pending ? "جارٍ التنفيذ…" : target.action === "delete" ? "حذف الإعلان" : "تجديد الإعلان"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
