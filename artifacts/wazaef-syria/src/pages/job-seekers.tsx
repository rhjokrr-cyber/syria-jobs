import { useEffect, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { useListJobSeekers, useListProvinces } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { JobSeekerCard } from "@/components/job-seeker-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Users, X } from "lucide-react";
import { LISTING_CATEGORIES } from "@/lib/listing-categories";
import type { ListingCategory } from "@workspace/api-client-react";

const field = "w-full rounded-xl border border-input bg-card px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";

export default function JobSeekers() {
  const searchString = useSearch();
  const paramsFromUrl = new URLSearchParams(searchString);
  const [, setLocation] = useLocation();
  const [profession, setProfession] = useState(paramsFromUrl.get("profession") ?? "");
  const [province, setProvince] = useState(paramsFromUrl.get("province") ?? "all");
  const [district, setDistrict] = useState(paramsFromUrl.get("district") ?? "all");
  const [category, setCategory] = useState(paramsFromUrl.get("category") ?? "all");
  const provincesQuery = useListProvinces();
  const params = { ...(profession.trim() ? { profession: profession.trim() } : {}), ...(province !== "all" ? { province } : {}), ...(district !== "all" ? { district } : {}), ...(category !== "all" ? { category: category as ListingCategory } : {}) };
  const seekersQuery = useListJobSeekers(params);
  const districts = provincesQuery.data?.find((item) => item.name === province)?.districts ?? [];

  useEffect(() => {
    const next = new URLSearchParams();
    if (profession.trim()) next.set("profession", profession.trim());
    if (province !== "all") next.set("province", province);
    if (district !== "all") next.set("district", district);
    if (category !== "all") next.set("category", category);
    setLocation(next.size ? `/job-seekers?${next.toString()}` : "/job-seekers", { replace: true });
  }, [profession, province, district, category, setLocation]);

  const clear = () => { setProfession(""); setProvince("all"); setDistrict("all"); setCategory("all"); };
  const hasFilters = Boolean(profession || province !== "all" || district !== "all" || category !== "all");
  return <Layout><main dir="rtl" className="min-h-[70dvh] bg-[linear-gradient(155deg,hsl(var(--background)),hsl(var(--secondary)/.38))] pb-14">
    <header className="border-b border-border bg-primary/[.045] py-9"><div className="mx-auto max-w-6xl px-4"><p className="text-xs font-bold tracking-[.16em] text-primary">دليل الكفاءات المحلية</p><h1 className="mt-2 text-3xl font-bold">باحثون عن عمل</h1><p className="mt-2 text-muted-foreground">اكتشف أصحاب الخبرة القريبين منك حسب المهنة والموقع.</p>
      <div className="mt-6 grid gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm md:grid-cols-[minmax(0,1fr)_190px_190px_190px_auto]">
        <div className="relative"><Search className="absolute right-3 top-3.5 h-5 w-5 text-muted-foreground"/><input aria-label="ابحث حسب المهنة" data-testid="input-seeker-profession" className={`${field} pr-10`} placeholder="المهنة أو التخصص" value={profession} onChange={e => setProfession(e.target.value)}/></div>
        <select aria-label="المحافظة" data-testid="select-seeker-province" className={field} value={province} onChange={e => {setProvince(e.target.value);setDistrict("all");}}><option value="all">كل المحافظات</option>{provincesQuery.data?.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}</select>
        <select aria-label="المنطقة" data-testid="select-seeker-district" className={field} value={district} onChange={e => setDistrict(e.target.value)} disabled={province === "all"}><option value="all">كل المناطق</option>{districts.map(d => <option key={d.id} value={d.name}>{d.name}</option>)}</select>
        <select aria-label="التصنيف" data-testid="select-seeker-category" className={field} value={category} onChange={e => setCategory(e.target.value)}><option value="all">كل التصنيفات</option>{LISTING_CATEGORIES.map(item => <option key={item} value={item}>{item}</option>)}</select>
        {hasFilters && <Button variant="ghost" data-testid="button-clear-seeker-filters" onClick={clear}><X className="ml-2 h-4 w-4"/>مسح</Button>}
      </div>
      {provincesQuery.isError && <p role="alert" className="mt-2 text-sm text-destructive">تعذّر تحميل المحافظات. <button type="button" className="underline" onClick={() => provincesQuery.refetch()}>إعادة المحاولة</button></p>}
    </div></header>
    <section className="mx-auto max-w-6xl px-4 py-9">
      <div className="mb-5 flex items-center justify-between"><h2 className="font-bold" data-testid="text-seeker-results">{seekersQuery.isLoading ? "جارٍ البحث…" : `الملفات (${seekersQuery.data?.total ?? 0})`}</h2><span className="text-sm text-muted-foreground">ملفات عامة منشورة من أصحابها</span></div>
      {seekersQuery.isLoading ? <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{[1,2,3,4,5,6].map(i => <Skeleton key={i} className="h-64 rounded-2xl"/>)}</div> : seekersQuery.isError ? <div role="alert" className="rounded-2xl border border-destructive/20 bg-card p-10 text-center"><p className="font-bold">تعذّر تحميل ملفات الباحثين</p><Button variant="outline" className="mt-4" onClick={() => seekersQuery.refetch()}>إعادة المحاولة</Button></div> : seekersQuery.data?.jobSeekers.length ? <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{seekersQuery.data.jobSeekers.map((seeker, i) => <JobSeekerCard key={seeker.id} seeker={seeker} index={i}/>)}</div> : <div className="rounded-2xl border border-dashed bg-card py-16 text-center"><Users className="mx-auto h-10 w-10 text-primary/50"/><h3 className="mt-4 text-xl font-bold">لا توجد ملفات مطابقة</h3><p className="mt-2 text-sm text-muted-foreground">غيّر خيارات البحث أو جرّب مهنة أخرى.</p>{hasFilters && <Button variant="outline" className="mt-5" onClick={clear}>مسح الفلاتر</Button>}</div>}
    </section>
  </main></Layout>;
}
