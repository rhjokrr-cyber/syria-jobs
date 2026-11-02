import { useMemo, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getGetAdminSessionQueryKey,
  getGetJobQueryKey,
  getGetJobSeekerQueryKey,
  getGetJobStatsQueryKey,
  getListAdminJobsQueryKey,
  getListAdminJobSeekersQueryKey,
  getListAdminReportsQueryKey,
  getListJobsQueryKey,
  getListJobSeekersQueryKey,
  getListRecentJobsQueryKey,
  useAdminLogin,
  useAdminLogout,
  useDeleteJob,
  useGetAdminSession,
  useListAdminJobs,
  useListAdminJobSeekers,
  useListAdminReports,
  useListProvinces,
  useDeleteJobSeeker,
  useSetJobSeekerVisibility,
  useSetJobVisibility,
  useUpdateJobSeeker,
  useUpdateJob,
  useReviewAdminReport,
} from "@workspace/api-client-react";
import type { Job, JobUpdate, JobSeeker, JobSeekerUpdate, JobSeekerUpdateContactMethod, JobSeekerUpdateDesiredJobType } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Archive, Check, Eye, EyeOff, Flag, KeyRound, LogOut, Pencil, Search, ShieldCheck, Trash2, X } from "lucide-react";

const fieldClass = "w-full rounded-xl border border-input bg-card px-4 py-3 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15";
const labelClass = "mb-2 block text-sm font-bold";

export default function Admin() {
  const queryClient = useQueryClient();
  const sessionQuery = useGetAdminSession({ query: { queryKey: getGetAdminSessionQueryKey(), retry: false } });
  const authenticated = sessionQuery.data?.authenticated === true;
  const jobsQuery = useListAdminJobs({ query: { queryKey: getListAdminJobsQueryKey(), enabled: authenticated } });
  const seekersQuery = useListAdminJobSeekers({ query: { queryKey: getListAdminJobSeekersQueryKey(), enabled: authenticated } });
  const reportsQuery = useListAdminReports({ query: { queryKey: getListAdminReportsQueryKey(), enabled: authenticated } });
  const provincesQuery = useListProvinces();
  const login = useAdminLogin();
  const logout = useAdminLogout();
  const deleteJob = useDeleteJob();
  const updateJob = useUpdateJob();
  const setVisibility = useSetJobVisibility();
  const updateSeeker = useUpdateJobSeeker();
  const deleteSeeker = useDeleteJobSeeker();
  const setSeekerVisibility = useSetJobSeekerVisibility();
  const reviewReport = useReviewAdminReport();
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "visible" | "hidden">("all");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState("");
  const [adminView, setAdminView] = useState<"jobs" | "seekers" | "reports">("jobs");
  const [deletingReport, setDeletingReport] = useState<string | null>(null);
  const [draft, setDraft] = useState({ title: "", description: "", contact: "", provinceId: "", districtId: "", salary: "", jobType: "" });
  const [seekerEdit, setSeekerEdit] = useState<number | null>(null);
  const [seekerDelete, setSeekerDelete] = useState<number | null>(null);
  const [seekerDraft, setSeekerDraft] = useState({ name: "", profession: "", districtId: "", experienceYears: "0", skills: "", bio: "", desiredJobType: "", contactMethod: "whatsapp" as JobSeekerUpdateContactMethod, contact: "" });

  const jobs = jobsQuery.data?.jobs ?? [];
  const filteredJobs = useMemo(() => jobs.filter((job) => {
    const matchesSearch = `${job.title} ${job.provinceName} ${job.districtName} ${job.contact}`.toLocaleLowerCase("ar").includes(search.trim().toLocaleLowerCase("ar"));
    const matchesVisibility = filter === "all" || (filter === "hidden" ? job.isHidden : !job.isHidden);
    return matchesSearch && matchesVisibility;
  }), [jobs, search, filter]);
  const seekers = seekersQuery.data?.jobSeekers ?? [];
  const refreshSeekerQueries = async (id?: number) => Promise.all([
    queryClient.invalidateQueries({ queryKey: getListAdminJobSeekersQueryKey() }),
    queryClient.invalidateQueries({ queryKey: getListJobSeekersQueryKey() }),
    ...(id ? [queryClient.invalidateQueries({ queryKey: getGetJobSeekerQueryKey(id) })] : []),
  ]);
  const beginSeekerEdit = (seeker: JobSeeker) => {
    setSeekerDraft({ name: seeker.name, profession: seeker.profession, districtId: String(seeker.districtId), experienceYears: String(seeker.experienceYears), skills: seeker.skills.join(", "), bio: seeker.bio, desiredJobType: seeker.desiredJobType ?? "", contactMethod: seeker.contactMethod, contact: seeker.contact });
    setSeekerEdit(seeker.id);
    setActionError("");
  };
  const saveSeekerEdit = async (event: FormEvent<HTMLFormElement>, seeker: JobSeeker) => {
    event.preventDefault();
    const data: JobSeekerUpdate = { name: seekerDraft.name.trim(), profession: seekerDraft.profession.trim(), districtId: Number(seekerDraft.districtId), experienceYears: Number(seekerDraft.experienceYears), skills: seekerDraft.skills.split(",").map(value => value.trim()).filter(Boolean).slice(0, 20), bio: seekerDraft.bio.trim(), desiredJobType: (seekerDraft.desiredJobType || null) as JobSeekerUpdateDesiredJobType, contactMethod: seekerDraft.contactMethod, contact: seekerDraft.contact.trim() };
    if (!data.districtId || !data.skills.length || data.bio.length < 20) { setActionError("راجع موقع الملف والنبذة والمهارات."); return; }
    try { await updateSeeker.mutateAsync({ id: seeker.id, data }); await refreshSeekerQueries(seeker.id); setSeekerEdit(null); setActionError(""); }
    catch { setActionError("تعذّر حفظ ملف الباحث."); }
  };
  const removeSeeker = async (id: number) => {
    try { await deleteSeeker.mutateAsync({ id, data: {} }); await refreshSeekerQueries(id); setSeekerDelete(null); }
    catch { setActionError("تعذّر حذف ملف الباحث."); }
  };
  const toggleSeekerVisibility = async (seeker: JobSeeker) => {
    try { await setSeekerVisibility.mutateAsync({ id: seeker.id, data: { isHidden: !seeker.isHidden } }); await refreshSeekerQueries(seeker.id); }
    catch { setActionError("تعذّر تحديث ظهور الملف."); }
  };

  const refreshListingQueries = async (id?: number) => Promise.all([
    queryClient.invalidateQueries({ queryKey: getListAdminJobsQueryKey() }),
    queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() }),
    queryClient.invalidateQueries({ queryKey: getListRecentJobsQueryKey() }),
    queryClient.invalidateQueries({ queryKey: getGetJobStatsQueryKey() }),
    ...(id ? [queryClient.invalidateQueries({ queryKey: getGetJobQueryKey(id) })] : []),
  ]);

  const submitLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginError("");
    if (!password.trim()) {
      setLoginError("أدخل كلمة مرور لوحة الإدارة.");
      return;
    }
    try {
      await login.mutateAsync({ data: { password } });
      setPassword("");
      await queryClient.invalidateQueries({ queryKey: getGetAdminSessionQueryKey() });
    } catch {
      setLoginError("تعذّر تسجيل الدخول. تحقق من كلمة المرور وحاول مجدداً.");
    }
  };

  const signOut = async () => {
    try {
      await logout.mutateAsync();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getGetAdminSessionQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getListAdminJobsQueryKey() }),
      ]);
    } catch {
      setActionError("تعذّر تسجيل الخروج. أعد المحاولة.");
    }
  };

  const startEdit = (job: Job) => {
    setDraft({
      title: job.title,
      description: job.description,
      contact: job.contact,
      provinceId: String(job.provinceId),
      districtId: String(job.districtId),
      salary: job.salary ?? "",
      jobType: job.jobType ?? "",
    });
    setActionError("");
    setEditingId(job.id);
  };

  const saveEdit = async (event: FormEvent<HTMLFormElement>, job: Job) => {
    event.preventDefault();
    if (draft.title.trim().length < 5 || draft.description.trim().length < 20 || draft.contact.trim().length < 5 || !draft.districtId) {
      setActionError("تحقق من العنوان والوصف ووسيلة التواصل وموقع الوظيفة.");
      return;
    }
    const data: JobUpdate = {
      title: draft.title.trim(),
      description: draft.description.trim(),
      contact: draft.contact.trim(),
      districtId: Number(draft.districtId),
      salary: draft.salary.trim() || null,
      jobType: draft.jobType || null,
    };
    try {
      await updateJob.mutateAsync({ id: job.id, data });
      await refreshListingQueries(job.id);
      setEditingId(null);
      setActionError("");
    } catch {
      setActionError("لم يتم حفظ التعديلات. حاول مجدداً.");
    }
  };

  const removeJob = async (id: number) => {
    try {
      await deleteJob.mutateAsync({ id, data: {} });
      await refreshListingQueries(id);
      setDeletingId(null);
    } catch {
      setActionError("تعذّر حذف الإعلان.");
    }
  };

  const toggleVisibility = async (job: Job) => {
    try {
      await setVisibility.mutateAsync({ id: job.id, data: { isHidden: !job.isHidden } });
      await refreshListingQueries(job.id);
    } catch {
      setActionError("تعذّر تحديث حالة ظهور الإعلان.");
    }
  };

  const resolveReport = async (
    listingType: "job" | "job_seeker",
    listingId: number,
    action: "restore" | "delete",
  ) => {
    try {
      await reviewReport.mutateAsync({
        listingType,
        listingId,
        data: { action },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getListAdminReportsQueryKey() }),
        ...(listingType === "job"
          ? [refreshListingQueries(listingId)]
          : [refreshSeekerQueries(listingId)]),
      ]);
      setDeletingReport(null);
      setActionError("");
    } catch {
      setActionError("تعذّرت مراجعة البلاغ. أعد المحاولة.");
    }
  };

  if (sessionQuery.isLoading) {
    return <Layout><div dir="rtl" className="mx-auto max-w-6xl space-y-5 px-4 py-12"><Skeleton className="h-10 w-1/3" /><Skeleton className="h-64 w-full rounded-2xl" /><Skeleton className="h-40 w-full rounded-2xl" /></div></Layout>;
  }

  if (!authenticated) {
    return (
      <Layout>
        <main dir="rtl" className="relative flex min-h-[76dvh] items-center justify-center overflow-hidden bg-[linear-gradient(150deg,hsl(var(--background)),hsl(var(--secondary)/.62))] px-4 py-12">
          <div className="absolute -right-20 top-10 h-72 w-72 rounded-full border border-primary/10" />
          <div className="absolute -right-8 top-22 h-48 w-48 rounded-full border border-primary/10" />
          <section className="relative w-full max-w-md rounded-[1.75rem] border border-border bg-card p-7 shadow-[0_28px_75px_-45px_hsl(var(--foreground)/.35)] md:p-9">
            <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground"><ShieldCheck size={26} /></div>
            <p className="text-xs font-bold tracking-[.18em] text-primary">وظائف سوريا · الإدارة</p>
            <h1 className="mt-3 text-2xl font-bold">مساحة الإدارة</h1>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">سجّل الدخول للوصول إلى الإعلانات وإدارة ظهورها. الجلسة محمية وتُدار بأمان من الخادم.</p>
            {sessionQuery.isError && <div className="mt-5 rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive"><p>تعذّر التحقق من جلسة الإدارة.</p><button type="button" onClick={() => sessionQuery.refetch()} className="mt-1 font-bold underline underline-offset-4">أعد المحاولة</button></div>}
            <form onSubmit={submitLogin} className="mt-7 space-y-4">
              <div>
                <label htmlFor="admin-password" className={labelClass}>كلمة المرور</label>
                <div className="relative">
                  <KeyRound size={17} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input id="admin-password" data-testid="input-admin-password" className={`${fieldClass} pr-11`} type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
                </div>
              </div>
              {loginError && <p role="alert" data-testid="status-admin-login-error" className="rounded-xl bg-destructive/5 p-3 text-sm font-semibold text-destructive">{loginError}</p>}
              <Button type="submit" data-testid="button-admin-login" disabled={login.isPending} className="h-12 w-full rounded-xl text-base font-bold">{login.isPending ? "جارٍ التحقق…" : "دخول آمن"}</Button>
            </form>
            <p className="mt-5 flex items-center justify-center gap-2 text-xs text-muted-foreground"><KeyRound size={13} /> لا تُحفظ كلمة المرور على هذا الجهاز.</p>
          </section>
        </main>
      </Layout>
    );
  }

  return (
    <Layout>
      <main dir="rtl" className="min-h-full bg-[linear-gradient(160deg,hsl(var(--background)),hsl(var(--secondary)/.35))] px-4 py-8 md:py-12">
        <div className="mx-auto max-w-6xl">
          <header className="mb-8 flex flex-col justify-between gap-5 border-b border-border pb-6 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold tracking-[.18em] text-primary">لوحة التحكم</p>
              <h1 className="mt-2 text-3xl font-bold">إدارة الإعلانات</h1>
              <p className="mt-2 text-sm text-muted-foreground">مراجعة وتحديث ظهور فرص العمل المنشورة على المنصة.</p>
            </div>
            <Button variant="outline" className="rounded-xl" onClick={signOut} disabled={logout.isPending} data-testid="button-admin-logout"><LogOut size={16} className="ml-2" />{logout.isPending ? "جارٍ الخروج…" : "تسجيل الخروج"}</Button>
          </header>

          <nav className="mb-6 flex flex-wrap gap-2" aria-label="أقسام الإدارة">
            <Button type="button" variant={adminView === "jobs" ? "default" : "outline"} onClick={() => setAdminView("jobs")} aria-pressed={adminView === "jobs"}>الوظائف</Button>
            <Button type="button" variant={adminView === "seekers" ? "default" : "outline"} onClick={() => setAdminView("seekers")} aria-pressed={adminView === "seekers"}>الباحثون عن عمل</Button>
            <Button type="button" variant={adminView === "reports" ? "default" : "outline"} onClick={() => setAdminView("reports")} aria-pressed={adminView === "reports"} data-testid="tab-admin-reports"><Flag size={15} className="ml-2"/>البلاغات <span className="mr-2 rounded-full bg-background/20 px-2 py-0.5 text-xs">{reportsQuery.data?.total ?? 0}</span></Button>
          </nav>

          <div className={adminView === "reports" ? "hidden" : "space-y-8"}>
          <section className="mb-6 grid gap-4 sm:grid-cols-[1fr_auto]">
            <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary"><Archive size={22} /></div>
              <div><p className="text-sm text-muted-foreground">إجمالي الإعلانات</p><p className="mt-1 text-2xl font-bold tabular-nums" data-testid="text-admin-job-count">{jobsQuery.data?.total ?? jobs.length}</p></div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-5 py-4 text-sm text-muted-foreground"><Eye size={17} className="text-primary" /><span>{jobs.filter((job) => !job.isHidden).length} ظاهر</span><span className="h-4 w-px bg-border" /><EyeOff size={17} /><span>{jobs.filter((job) => job.isHidden).length} مخفي</span></div>
          </section>

          <section className={`overflow-hidden rounded-[1.5rem] border border-border bg-card ${adminView === "jobs" ? "block" : "hidden"}`}>
            <div className="flex flex-col gap-4 border-b border-border p-4 md:flex-row md:items-center md:justify-between md:px-6">
              <div>
                <h2 className="font-bold">جميع الإعلانات</h2>
                <p className="mt-1 text-xs text-muted-foreground">تشمل النتائج الإعلانات المخفية.</p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative min-w-56">
                  <Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input aria-label="البحث في الإعلانات" data-testid="input-admin-search" className={`${fieldClass} py-2.5 pr-9 text-sm`} placeholder="ابحث بالعنوان أو الموقع…" value={search} onChange={(event) => setSearch(event.target.value)} />
                </div>
                <select aria-label="تصفية حالة الإعلان" data-testid="select-admin-visibility-filter" className={`${fieldClass} py-2.5 text-sm sm:w-40`} value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}><option value="all">كل الإعلانات</option><option value="visible">الظاهرة فقط</option><option value="hidden">المخفية فقط</option></select>
              </div>
            </div>
            {actionError && <div role="alert" data-testid="status-admin-action-error" className="mx-4 mt-4 flex items-center justify-between rounded-xl bg-destructive/5 px-4 py-3 text-sm font-semibold text-destructive md:mx-6"><span>{actionError}</span><button type="button" onClick={() => setActionError("")} aria-label="إغلاق رسالة الخطأ"><X size={16} /></button></div>}
            {jobsQuery.isLoading ? (
              <div className="space-y-3 p-5">{[1, 2, 3].map((item) => <Skeleton key={item} className="h-24 w-full rounded-xl" />)}</div>
            ) : jobsQuery.isError ? (
              <div className="p-10 text-center"><p className="font-bold">تعذّر تحميل الإعلانات</p><p className="mt-2 text-sm text-muted-foreground">تحقق من اتصالك، ثم أعد تحميل القائمة.</p><Button className="mt-4 rounded-xl" variant="outline" onClick={() => jobsQuery.refetch()} data-testid="button-retry-admin-jobs">إعادة المحاولة</Button></div>
            ) : filteredJobs.length === 0 ? (
              <div className="p-12 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-primary"><Search size={20} /></div><h3 className="mt-4 font-bold">{jobs.length ? "لا توجد نتائج مطابقة" : "لا توجد إعلانات بعد"}</h3><p className="mt-2 text-sm text-muted-foreground">{jobs.length ? "جرّب تغيير كلمات البحث أو حالة الظهور." : "ستظهر الإعلانات الجديدة هنا عند نشرها."}</p>{search && <Button variant="ghost" className="mt-2" onClick={() => setSearch("")}>مسح البحث</Button>}</div>
            ) : (
              <div className="divide-y divide-border">
                {filteredJobs.map((job) => (
                  <article key={job.id} data-testid={`row-admin-job-${job.id}`} className={`p-4 transition-colors md:px-6 ${job.isHidden ? "bg-muted/30" : ""}`}>
                    {editingId === job.id ? (
                      <form onSubmit={(event) => saveEdit(event, job)} className="space-y-4 rounded-2xl border border-primary/20 bg-primary/[.025] p-4">
                        <div className="flex items-center justify-between"><div><p className="text-xs font-bold text-primary">تعديل الإعلان · #{job.id}</p><h3 className="mt-1 font-bold">{job.title}</h3></div><Button type="button" size="icon" variant="ghost" onClick={() => setEditingId(null)} aria-label="إلغاء التعديل"><X size={18} /></Button></div>
                        <div><label className={labelClass} htmlFor={`admin-title-${job.id}`}>العنوان</label><input id={`admin-title-${job.id}`} data-testid={`input-admin-title-${job.id}`} className={fieldClass} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} required minLength={5} /></div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div><label className={labelClass} htmlFor={`admin-province-${job.id}`}>المحافظة</label><select id={`admin-province-${job.id}`} className={fieldClass} value={draft.provinceId} onChange={(event) => setDraft({ ...draft, provinceId: event.target.value, districtId: "" })}><option value="">اختر المحافظة</option>{provincesQuery.data?.map((province) => <option key={province.id} value={province.id}>{province.name}</option>)}</select></div>
                          <div><label className={labelClass} htmlFor={`admin-district-${job.id}`}>المنطقة</label><select id={`admin-district-${job.id}`} className={fieldClass} value={draft.districtId} onChange={(event) => setDraft({ ...draft, districtId: event.target.value })} required><option value="">اختر المنطقة</option>{provincesQuery.data?.find((province) => province.id === Number(draft.provinceId))?.districts.map((district) => <option key={district.id} value={district.id}>{district.name}</option>)}</select></div>
                        </div>
                        <div><label className={labelClass} htmlFor={`admin-description-${job.id}`}>الوصف</label><textarea id={`admin-description-${job.id}`} className={`${fieldClass} min-h-28 leading-7`} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} required minLength={20} /></div>
                        <div className="grid gap-3 sm:grid-cols-3">
                          <div><label className={labelClass} htmlFor={`admin-contact-${job.id}`}>التواصل</label><input id={`admin-contact-${job.id}`} className={fieldClass} value={draft.contact} onChange={(event) => setDraft({ ...draft, contact: event.target.value })} required minLength={5} /></div>
                          <div><label className={labelClass} htmlFor={`admin-type-${job.id}`}>نوع الدوام</label><select id={`admin-type-${job.id}`} className={fieldClass} value={draft.jobType} onChange={(event) => setDraft({ ...draft, jobType: event.target.value })}><option value="">غير محدد</option><option value="دوام كامل">دوام كامل</option><option value="دوام جزئي">دوام جزئي</option><option value="عمل عن بعد">عمل عن بعد</option><option value="عمل حر">عمل حر</option><option value="تدريب">تدريب</option></select></div>
                          <div><label className={labelClass} htmlFor={`admin-salary-${job.id}`}>الراتب</label><input id={`admin-salary-${job.id}`} className={fieldClass} value={draft.salary} onChange={(event) => setDraft({ ...draft, salary: event.target.value })} /></div>
                        </div>
                        <div className="flex justify-end gap-2"><Button type="button" variant="outline" className="rounded-xl" onClick={() => setEditingId(null)}>إلغاء</Button><Button type="submit" className="rounded-xl" disabled={updateJob.isPending} data-testid={`button-admin-save-${job.id}`}>{updateJob.isPending ? "جارٍ الحفظ…" : <><Check size={15} className="ml-2" />حفظ التعديلات</>}</Button></div>
                      </form>
                    ) : (
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold leading-6">{job.title}</h3><Badge variant="outline" className={job.isHidden ? "border-amber-500/30 bg-amber-500/5 text-amber-800" : "border-primary/20 bg-primary/5 text-primary"}>{job.isHidden ? "مخفي" : "ظاهر"}</Badge>{job.jobType && <Badge variant="secondary" className="font-medium">{job.jobType}</Badge>}</div>
                          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"><span>{job.provinceName}، {job.districtName}</span><span>رقم الإعلان {job.id}</span><span>{new Intl.DateTimeFormat("ar-SY", { dateStyle: "medium" }).format(new Date(job.createdAt))}</span></div>
                          <p className="mt-2 line-clamp-1 text-sm text-muted-foreground">{job.description}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button variant="outline" size="sm" className="rounded-lg" onClick={() => startEdit(job)} data-testid={`button-admin-edit-${job.id}`}><Pencil size={14} className="ml-1.5" />تعديل</Button>
                          <Button variant="outline" size="sm" className="rounded-lg" onClick={() => toggleVisibility(job)} disabled={setVisibility.isPending} data-testid={`button-admin-visibility-${job.id}`}>{job.isHidden ? <><Eye size={14} className="ml-1.5" />استعادة</> : <><EyeOff size={14} className="ml-1.5" />إخفاء</>}</Button>
                          {deletingId === job.id ? <><Button variant="outline" size="sm" className="rounded-lg" onClick={() => setDeletingId(null)}>إلغاء</Button><Button variant="destructive" size="sm" className="rounded-lg" disabled={deleteJob.isPending} onClick={() => removeJob(job.id)} data-testid={`button-admin-confirm-delete-${job.id}`}>{deleteJob.isPending ? "جارٍ الحذف…" : "تأكيد الحذف"}</Button></> : <Button variant="ghost" size="sm" className="rounded-lg text-destructive hover:bg-destructive/5 hover:text-destructive" onClick={() => setDeletingId(job.id)} data-testid={`button-admin-delete-${job.id}`}><Trash2 size={14} className="ml-1.5" />حذف</Button>}
                        </div>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
          <section className={`overflow-hidden rounded-[1.5rem] border border-border bg-card ${adminView === "seekers" ? "block" : "hidden"}`} data-testid="section-admin-job-seekers">
            <header className="flex flex-col justify-between gap-3 border-b border-border p-5 sm:flex-row sm:items-center md:px-6"><div><h2 className="font-bold">ملفات الباحثين عن عمل</h2><p className="mt-1 text-xs text-muted-foreground">إدارة الملفات العامة وحالة ظهورها.</p></div><Badge variant="secondary">{seekers.length} ملف</Badge></header>
            {seekersQuery.isLoading ? <div className="space-y-3 p-5">{[1,2,3].map(i=><Skeleton key={i} className="h-20 rounded-xl"/>)}</div> : seekersQuery.isError ? <div className="p-8 text-center"><p className="font-bold">تعذّر تحميل ملفات الباحثين</p><Button variant="outline" className="mt-3" onClick={()=>seekersQuery.refetch()} data-testid="button-retry-admin-seekers">إعادة المحاولة</Button></div> : seekers.length===0 ? <div className="p-10 text-center text-sm text-muted-foreground">لا توجد ملفات باحثين بعد.</div> : <div className="divide-y divide-border">
              {seekers.map(seeker=><article key={seeker.id} data-testid={`row-admin-seeker-${seeker.id}`} className={`p-4 md:px-6 ${seeker.isHidden?"bg-muted/30":""}`}>
                {seekerEdit===seeker.id ? <form onSubmit={event=>saveSeekerEdit(event,seeker)} className="space-y-3 rounded-xl border border-primary/20 bg-primary/[.025] p-4">
                  <div className="flex items-center justify-between"><h3 className="font-bold">تعديل ملف {seeker.name}</h3><Button type="button" variant="ghost" size="icon" onClick={()=>setSeekerEdit(null)} aria-label="إلغاء التعديل"><X size={17}/></Button></div>
                  <div className="grid gap-3 sm:grid-cols-2"><input aria-label="الاسم" data-testid={`input-admin-seeker-name-${seeker.id}`} className={fieldClass} value={seekerDraft.name} onChange={e=>setSeekerDraft({...seekerDraft,name:e.target.value})} required/><input aria-label="المهنة" className={fieldClass} value={seekerDraft.profession} onChange={e=>setSeekerDraft({...seekerDraft,profession:e.target.value})} required/></div>
                  <div className="grid gap-3 sm:grid-cols-2"><select aria-label="المنطقة" className={fieldClass} value={seekerDraft.districtId} onChange={e=>setSeekerDraft({...seekerDraft,districtId:e.target.value})}><option value="">اختر المنطقة</option>{provincesQuery.data?.flatMap(province=>province.districts.map(district=><option key={district.id} value={district.id}>{province.name}، {district.name}</option>))}</select><input aria-label="سنوات الخبرة" type="number" min="0" max="60" className={fieldClass} value={seekerDraft.experienceYears} onChange={e=>setSeekerDraft({...seekerDraft,experienceYears:e.target.value})}/></div>
                  <div><label className={labelClass}>المهارات مفصولة بفواصل</label><textarea className={`${fieldClass} min-h-20`} value={seekerDraft.skills} onChange={e=>setSeekerDraft({...seekerDraft,skills:e.target.value})}/><div className="mt-2 flex max-w-full flex-wrap gap-2 whitespace-normal [overflow-wrap:anywhere]">{seekerDraft.skills.split(",").filter(Boolean).map((skill,i)=><Badge key={`${skill}-${i}`} className="max-w-full whitespace-normal [overflow-wrap:anywhere]">{skill.trim()}</Badge>)}</div></div>
                  <textarea aria-label="النبذة" className={`${fieldClass} min-h-24`} value={seekerDraft.bio} onChange={e=>setSeekerDraft({...seekerDraft,bio:e.target.value})} minLength={20} required/>
                  <div className="grid gap-3 sm:grid-cols-3"><select aria-label="نوع العمل" className={fieldClass} value={seekerDraft.desiredJobType} onChange={e=>setSeekerDraft({...seekerDraft,desiredJobType:e.target.value})}><option value="">غير محدد</option><option>دوام كامل</option><option>دوام جزئي</option><option>عمل عن بعد</option><option>عمل حر</option></select><select aria-label="طريقة التواصل" className={fieldClass} value={seekerDraft.contactMethod} onChange={e=>setSeekerDraft({...seekerDraft,contactMethod:e.target.value as JobSeekerUpdateContactMethod})}><option value="whatsapp">واتساب</option><option value="phone">هاتف</option></select><input aria-label="رقم التواصل" className={fieldClass} value={seekerDraft.contact} onChange={e=>setSeekerDraft({...seekerDraft,contact:e.target.value})} required/></div>
                  <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={()=>setSeekerEdit(null)}>إلغاء</Button><Button type="submit" disabled={updateSeeker.isPending} data-testid={`button-admin-save-seeker-${seeker.id}`}>{updateSeeker.isPending?"جارٍ الحفظ…":"حفظ الملف"}</Button></div>
                </form> : <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">{seeker.name}</h3><Badge variant="outline" className={seeker.isHidden?"border-amber-500/30 text-amber-800":"border-primary/20 text-primary"}>{seeker.isHidden?"مخفي":"ظاهر"}</Badge><Badge variant="secondary">{seeker.profession}</Badge></div><p className="mt-2 text-xs text-muted-foreground">{seeker.provinceName}، {seeker.districtName} · {seeker.experienceYears} سنوات خبرة · ملف #{seeker.id}</p><p className="mt-2 line-clamp-1 text-sm text-muted-foreground">{seeker.bio}</p><div className="mt-2 flex max-w-full flex-wrap gap-1.5 whitespace-normal [overflow-wrap:anywhere]">{seeker.skills.map((skill,i)=><Badge key={`${skill}-${i}`} variant="outline" className="max-w-full whitespace-normal [overflow-wrap:anywhere]">{skill}</Badge>)}</div></div>
                  <div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={()=>beginSeekerEdit(seeker)} data-testid={`button-admin-edit-seeker-${seeker.id}`}><Pencil size={14} className="ml-1"/>تعديل</Button><Button variant="outline" size="sm" onClick={()=>toggleSeekerVisibility(seeker)} disabled={setSeekerVisibility.isPending} data-testid={`button-admin-visibility-seeker-${seeker.id}`}>{seeker.isHidden?<><Eye size={14} className="ml-1"/>استعادة</>:<><EyeOff size={14} className="ml-1"/>إخفاء</>}</Button>{seekerDelete===seeker.id?<><Button size="sm" variant="outline" onClick={()=>setSeekerDelete(null)}>إلغاء</Button><Button size="sm" variant="destructive" disabled={deleteSeeker.isPending} onClick={()=>removeSeeker(seeker.id)} data-testid={`button-admin-confirm-delete-seeker-${seeker.id}`}>{deleteSeeker.isPending?"جارٍ الحذف…":"تأكيد الحذف"}</Button></>:<Button variant="ghost" size="sm" className="text-destructive" onClick={()=>setSeekerDelete(seeker.id)} data-testid={`button-admin-delete-seeker-${seeker.id}`}><Trash2 size={14} className="ml-1"/>حذف</Button>}</div>
                </div>}
              </article>)}
            </div>}
          </section>
          </div>

          {adminView === "reports" && <section className="overflow-hidden rounded-[1.5rem] border border-border bg-card" data-testid="section-admin-reports">
            <header className="flex flex-col justify-between gap-2 border-b border-border p-5 sm:flex-row sm:items-center md:px-6">
              <div><h2 className="font-bold">البلاغات الواردة</h2><p className="mt-1 text-xs text-muted-foreground">الإعلانات التي وصلت بلاغاتها إلى حد الإخفاء، أو ما زالت بانتظار المراجعة.</p></div>
              <Badge variant="secondary">{reportsQuery.data?.total ?? 0} إعلان بانتظار المراجعة</Badge>
            </header>
            {actionError && <div role="alert" className="mx-4 mt-4 rounded-xl bg-destructive/5 px-4 py-3 text-sm font-semibold text-destructive md:mx-6">{actionError}</div>}
            {reportsQuery.isLoading ? <div className="space-y-3 p-5">{[1,2,3].map(item=><Skeleton key={item} className="h-32 rounded-xl"/>)}</div>
              : reportsQuery.isError ? <div className="p-10 text-center"><p className="font-bold">تعذّر تحميل البلاغات</p><Button className="mt-4" variant="outline" onClick={()=>reportsQuery.refetch()}>إعادة المحاولة</Button></div>
              : !reportsQuery.data?.reports.length ? <div className="p-12 text-center text-sm text-muted-foreground"><Flag className="mx-auto mb-3 text-primary" size={24}/>لا توجد بلاغات بانتظار المراجعة.</div>
              : <div className="divide-y divide-border">{reportsQuery.data.reports.map((report) => {
                const key = `${report.listingType}:${report.listingId}`;
                const reasonLabels: Record<string, string> = { fraud: "احتيال", money_request: "طلب مال", abusive_content: "محتوى مسيء", incorrect_information: "معلومات خاطئة", duplicate: "مكرر" };
                return <article key={key} data-testid={`row-admin-report-${key}`} className="p-4 md:p-6">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">{report.listingTitle}</h3><Badge variant="outline">{report.listingType === "job" ? "وظيفة" : "باحث عن عمل"}</Badge><Badge variant={report.isHidden ? "destructive" : "secondary"}>{report.isHidden ? "مخفي" : "ظاهر"}</Badge></div>
                      <p className="mt-2 text-xs text-muted-foreground">{report.provinceName && report.districtName ? `${report.provinceName}، ${report.districtName} · ` : ""}الإعلان #{report.listingId} · {report.totalReports} بلاغات</p>
                      {!report.targetExists && <p className="mt-2 text-sm font-semibold text-amber-700">الإعلان محذوف مسبقاً؛ يمكنك إغلاق البلاغات من القائمة.</p>}
                      <ul className="mt-3 flex flex-wrap gap-2">{report.reports.map(item=><li key={item.id} className="rounded-lg bg-secondary px-3 py-1.5 text-xs">{reasonLabels[item.reason] ?? item.reason} · {new Intl.DateTimeFormat("ar-SY",{dateStyle:"medium",timeStyle:"short"}).format(new Date(item.createdAt))}</li>)}</ul>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {report.targetExists && <Button variant="outline" size="sm" className="rounded-lg" disabled={reviewReport.isPending} onClick={()=>resolveReport(report.listingType,report.listingId,"restore")} data-testid={`button-admin-restore-report-${key}`}><Eye size={14} className="ml-1.5"/>إعادة الإعلان وإغلاق البلاغات</Button>}
                      {deletingReport === key ? <><Button variant="outline" size="sm" onClick={()=>setDeletingReport(null)}>إلغاء</Button><Button variant="destructive" size="sm" disabled={reviewReport.isPending} onClick={()=>resolveReport(report.listingType,report.listingId,"delete")} data-testid={`button-admin-confirm-report-delete-${key}`}>{report.targetExists ? "تأكيد حذف الإعلان" : "إغلاق البلاغات"}</Button></>
                        : <Button variant="ghost" size="sm" className="rounded-lg text-destructive hover:bg-destructive/5 hover:text-destructive" onClick={()=>setDeletingReport(key)} data-testid={`button-admin-delete-report-${key}`}><Trash2 size={14} className="ml-1.5"/>{report.targetExists ? "حذف الإعلان" : "إغلاق البلاغات"}</Button>}
                    </div>
                  </div>
                </article>;
              })}</div>}
          </section>}
          <p className="mt-5 flex items-center justify-center gap-2 text-xs text-muted-foreground"><ShieldCheck size={14} /> لوحة الإدارة متاحة بجلسة آمنة من الخادم فقط.</p>
        </div>
      </main>
    </Layout>
  );
}
