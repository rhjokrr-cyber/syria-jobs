import { useState, type FormEvent } from "react";
import { useLocation, useParams } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { getGetJobSeekerQueryKey, getListAdminJobSeekersQueryKey, getListJobSeekersQueryKey, useDeleteJobSeeker, useGetJobSeeker, useListProvinces, useUpdateJobSeeker } from "@workspace/api-client-react";
import type { JobSeekerUpdate, JobSeekerUpdateContactMethod, JobSeekerUpdateDesiredJobType, ListingCategory } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { ListingSafetyNotice } from "@/components/listing-safety-notice";
import { ListingShareButton } from "@/components/listing-share-button";
import { LISTING_CATEGORIES } from "@/lib/listing-categories";
import { expiryLabel } from "@/lib/listing-expiry";
import { normalizeSyrianMobileNumber } from "@/lib/syrian-phone";
import { useListingMeta } from "@/hooks/use-listing-meta";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { BriefcaseBusiness, Check, ChevronRight, FileText, LockKeyhole, MapPin, Pencil, Phone, ShieldCheck, Trash2 } from "lucide-react";

const inputClass = "w-full rounded-xl border border-input bg-card px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";
const labelClass = "mb-2 block text-sm font-bold";

export default function JobSeekerDetail() {
  const id = Number.parseInt(useParams<{id:string}>().id || "0", 10);
  const [, setLocation] = useLocation();
  const client = useQueryClient();
  const profile = useGetJobSeeker(id, { query: { queryKey: getGetJobSeekerQueryKey(id), enabled: Number.isFinite(id) && id > 0, retry: false } });
  const provinces = useListProvinces();
  const update = useUpdateJobSeeker();
  const remove = useDeleteJobSeeker();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [draft, setDraft] = useState({ name:"", profession:"", provinceId:"", districtId:"", experienceYears:"0", skills:"", bio:"", desiredJobType:"", contactMethod:"whatsapp" as JobSeekerUpdateContactMethod, contact:"", category:"" });
  const currentSeeker = profile.data;
  useListingMeta(
    currentSeeker ? `${currentSeeker.name}، ${currentSeeker.profession}` : "ملف باحث عن عمل",
    currentSeeker?.bio ?? "ملف مهني لباحث عن عمل في سوريا.",
    `/seeker/${id}`,
  );
  const refresh = async () => Promise.all([
    client.invalidateQueries({ queryKey: getGetJobSeekerQueryKey(id) }),
    client.invalidateQueries({ queryKey: getListJobSeekersQueryKey() }),
    client.invalidateQueries({ queryKey: getListAdminJobSeekersQueryKey() }),
  ]);
  if (profile.isLoading) return <Layout><div dir="rtl" className="mx-auto max-w-4xl space-y-5 px-4 py-12"><Skeleton className="h-10 w-2/3"/><Skeleton className="h-56 rounded-2xl"/><Skeleton className="h-28 rounded-2xl"/></div></Layout>;
  if (profile.isError || !profile.data) return <Layout><div dir="rtl" className="mx-auto max-w-3xl px-4 py-24 text-center"><h1 className="text-2xl font-bold">لم نعثر على هذا الملف</h1><p className="mt-2 text-muted-foreground">قد يكون الملف قد حُذف أو لم يعد متاحاً.</p><Button variant="outline" className="mt-6 ml-2" onClick={()=>profile.refetch()} data-testid="button-retry-seeker-detail">إعادة المحاولة</Button><Button className="mt-6" onClick={()=>setLocation("/job-seekers")} data-testid="button-back-seekers">العودة إلى الباحثين</Button></div></Layout>;
  const seeker = profile.data;
  const districts = provinces.data?.find(p => p.id === Number(draft.provinceId))?.districts ?? [];
  const startEdit = () => {
    setDraft({ name:seeker.name, profession:seeker.profession, provinceId:String(seeker.provinceId), districtId:String(seeker.districtId), experienceYears:String(seeker.experienceYears), skills:seeker.skills.join(", "), bio:seeker.bio, desiredJobType:seeker.desiredJobType ?? "", contactMethod:seeker.contactMethod, contact:seeker.contact, category:seeker.category ?? "" });
    setEditing(true); setError("");
  };
  const unlock = (event:FormEvent) => { event.preventDefault(); if (!/^\d{4}$/.test(pin)) { setError("أدخل رمز الإدارة المكوّن من أربعة أرقام."); return; } setUnlocked(true); setError(""); };
  const save = async (event:FormEvent) => {
    event.preventDefault();
    const skills = draft.skills.split(",").map(s=>s.trim()).filter(Boolean).slice(0,20);
    if (!/^\d{4}$/.test(pin) || !draft.districtId || draft.bio.trim().length < 20 || !skills.length) { setError("تحقق من الرمز والموقع والنبذة والمهارات."); return; }
    const normalizedContact=draft.contactMethod==="whatsapp"?normalizeSyrianMobileNumber(draft.contact):null;
    if(draft.contactMethod==="whatsapp"&&!normalizedContact){setError("أدخل رقم واتساب سورياً صحيحاً أو اختر الهاتف.");return;}
    const data:JobSeekerUpdate = { name:draft.name.trim(), profession:draft.profession.trim(), districtId:Number(draft.districtId), experienceYears:Number(draft.experienceYears), skills, bio:draft.bio.trim(), desiredJobType:(draft.desiredJobType||null) as JobSeekerUpdateDesiredJobType, contactMethod:draft.contactMethod, contact:normalizedContact??draft.contact.trim(), category:(draft.category?draft.category:null) as ListingCategory|null, pin };
    try { await update.mutateAsync({id,data}); setPin(""); await refresh(); setEditing(false); setError(""); }
    catch { setPin(""); setError("تعذّر حفظ التعديلات. تحقق من رمز الإدارة وحاول مجدداً."); }
  };
  const deleteProfile = async () => {
    try { await remove.mutateAsync({id,data:{pin}}); setPin(""); await refresh(); setLocation("/job-seekers"); }
    catch { setPin(""); setDeleting(false); setError("تعذّر الحذف. تحقق من رمز الإدارة وحاول مجدداً."); }
  };
  const contactUrl = seeker.contactMethod === "whatsapp" ? `https://wa.me/${seeker.contact.replace(/\D/g,"")}` : `tel:${seeker.contact}`;
  return <Layout><main dir="rtl" className="min-h-[70dvh] bg-[linear-gradient(145deg,hsl(var(--background)),hsl(var(--secondary)/.34))] pb-14">
    <div className="border-b border-border bg-card/70"><div className="mx-auto max-w-5xl px-4 py-3"><Button variant="ghost" className="gap-2 text-muted-foreground" onClick={()=>setLocation("/job-seekers")} data-testid="button-return-seekers"><ChevronRight size={18}/>دليل الباحثين</Button></div></div>
    <div className="mx-auto max-w-5xl px-4 py-8 md:py-12"><article className="overflow-hidden rounded-[1.75rem] border border-border bg-card shadow-lg shadow-foreground/[.04]">
      <header className="border-b border-border bg-[linear-gradient(110deg,hsl(var(--primary)/.1),transparent_65%)] px-5 py-8 md:px-9"><div className="flex flex-wrap items-start justify-between gap-5"><div><div className="mb-3 flex flex-wrap gap-2"><Badge className="bg-primary/10 text-primary hover:bg-primary/10">{seeker.desiredJobType||"متاح للعمل"}</Badge>{seeker.category&&<Badge variant="outline" className="border-primary/20 text-primary">{seeker.category}</Badge>}{seeker.isHidden&&<Badge variant="outline">ملف مخفي</Badge>}</div><h1 className="text-3xl font-bold" data-testid={`text-seeker-title-${id}`}>{seeker.name}</h1><p className="mt-2 text-lg font-semibold text-primary">{seeker.profession}</p><div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground"><span className="flex items-center gap-2"><MapPin size={16} className="text-primary"/>{seeker.provinceName}، {seeker.districtName}</span><span className="flex items-center gap-2"><BriefcaseBusiness size={16} className="text-primary"/>{seeker.experienceYears===0?"خبرة مبتدئة":`${seeker.experienceYears} سنوات خبرة`}</span><span data-testid={`text-seeker-expiry-${id}`}>{expiryLabel(seeker.expiresAt)}</span></div></div><div className="flex flex-wrap items-center gap-2"><ListingShareButton title={`${seeker.name}، ${seeker.profession}`} description={seeker.bio} path={`/seeker/${seeker.id}`}/><div className="rounded-2xl border border-primary/15 bg-card px-5 py-3 text-sm"><span className="block text-xs text-muted-foreground">طريقة التواصل</span><strong className="text-primary">{seeker.contactMethod==="whatsapp"?"واتساب":"هاتف"}</strong></div></div></div></header>
      {editing ? <form onSubmit={save} className="space-y-5 p-5 md:p-9">
        <div className="flex items-center justify-between border-b border-border pb-3"><h2 className="text-xl font-bold">تعديل الملف</h2><Button type="button" variant="ghost" onClick={()=>setEditing(false)} aria-label="إلغاء التعديل"><span>إغلاق</span></Button></div>
        <div className="grid gap-4 sm:grid-cols-2"><div><label className={labelClass}>الاسم</label><input data-testid="input-edit-seeker-name" className={inputClass} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})} required minLength={2}/></div><div><label className={labelClass}>المهنة</label><input className={inputClass} value={draft.profession} onChange={e=>setDraft({...draft,profession:e.target.value})} required minLength={2}/></div></div>
        <div className="grid gap-4 sm:grid-cols-2"><div><label className={labelClass}>المحافظة</label><select className={inputClass} value={draft.provinceId} onChange={e=>setDraft({...draft,provinceId:e.target.value,districtId:""})}>{provinces.data?.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></div><div><label className={labelClass}>المنطقة</label><select className={inputClass} value={draft.districtId} onChange={e=>setDraft({...draft,districtId:e.target.value})}>{districts.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></div></div>
        <div className="grid gap-4 sm:grid-cols-2"><div><label className={labelClass}>سنوات الخبرة</label><input type="number" min="0" max="60" className={inputClass} value={draft.experienceYears} onChange={e=>setDraft({...draft,experienceYears:e.target.value})}/></div><div><label className={labelClass}>نوع العمل المطلوب</label><select className={inputClass} value={draft.desiredJobType} onChange={e=>setDraft({...draft,desiredJobType:e.target.value})}><option value="">غير محدد</option><option>دوام كامل</option><option>دوام جزئي</option><option>عمل عن بعد</option><option>عمل حر</option></select></div></div>
        <div><label className={labelClass}>المهارات (افصل بينها بفاصلة)</label><textarea data-testid="input-edit-seeker-skills" className={`${inputClass} min-h-20`} value={draft.skills} onChange={e=>setDraft({...draft,skills:e.target.value})}/><div className="mt-2 flex max-w-full flex-wrap gap-2 whitespace-normal [overflow-wrap:anywhere]">{draft.skills.split(",").filter(Boolean).map((s,i)=><Badge key={`${s}-${i}`} className="max-w-full whitespace-normal [overflow-wrap:anywhere]">{s.trim()}</Badge>)}</div></div>
        <div><label className={labelClass}>النبذة</label><textarea data-testid="input-edit-seeker-bio" className={`${inputClass} min-h-28 leading-7`} value={draft.bio} onChange={e=>setDraft({...draft,bio:e.target.value})} minLength={20} required/></div>
        <div className="grid gap-4 sm:grid-cols-2"><div><label className={labelClass}>وسيلة التواصل</label><select className={inputClass} value={draft.contactMethod} onChange={e=>setDraft({...draft,contactMethod:e.target.value as JobSeekerUpdateContactMethod})}><option value="whatsapp">واتساب</option><option value="phone">هاتف</option></select></div><div><label className={labelClass}>رقم التواصل</label><input className={inputClass} type="tel" inputMode="tel" value={draft.contact} onChange={e=>setDraft({...draft,contact:e.target.value})} required minLength={5} placeholder={draft.contactMethod==="whatsapp"?"09xxxxxxxx أو +9639xxxxxxxx":"رقم الهاتف"}/></div></div>
        <div><label className={labelClass}>التصنيف</label><select className={inputClass} value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})}><option value="">بدون تصنيف</option>{LISTING_CATEGORIES.map(item=><option key={item} value={item}>{item}</option>)}</select></div>
        <div><label className={labelClass}>رمز PIN للتأكيد</label><input data-testid="input-edit-seeker-pin" type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="new-password" className={`${inputClass} max-w-48 text-center tracking-[.4em]`} value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,"").slice(0,4))} required/></div>
        {error&&<p role="alert" data-testid="status-seeker-action-error" className="rounded-xl bg-destructive/5 p-3 text-sm font-semibold text-destructive">{error}</p>}<div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={()=>setEditing(false)}>إلغاء</Button><Button type="submit" disabled={update.isPending} data-testid="button-save-seeker">{update.isPending?"جارٍ الحفظ…":<><Check size={15} className="ml-2"/>حفظ التعديلات</>}</Button></div>
      </form> : <div className="grid gap-8 p-5 md:grid-cols-[minmax(0,1fr)_280px] md:p-9"><div className="space-y-7"><section><h2 className="mb-3 flex items-center gap-2 text-lg font-bold"><FileText size={19} className="text-primary"/>نبذة مهنية</h2><p className="whitespace-pre-wrap text-[15px] leading-8">{seeker.bio}</p></section><section><h2 className="mb-3 font-bold">المهارات</h2><div className="flex max-w-full flex-wrap gap-2 whitespace-normal [overflow-wrap:anywhere]" data-testid="list-detail-seeker-skills">{seeker.skills.map((s,i)=><Badge key={`${s}-${i}`} variant="secondary" className="max-w-full whitespace-normal [overflow-wrap:anywhere]">{s}</Badge>)}</div></section><section className="rounded-2xl border border-border bg-secondary/40 p-5"><h2 className="mb-2 flex items-center gap-2 font-bold"><Phone size={18} className="text-primary"/>التواصل العام</h2><p className="text-sm text-muted-foreground">طريقة التواصل: {seeker.contactMethod==="whatsapp"?"واتساب":"هاتف"}</p>{seeker.contactMethod==="whatsapp"?<a href={contactUrl} target="_blank" rel="noreferrer" data-testid="link-seeker-public-contact" className="mt-3 inline-flex items-center rounded-xl bg-[#25D366] px-4 py-2.5 font-bold text-white transition hover:bg-[#1ebe5d]">تواصل عبر واتساب</a>:<a href={contactUrl} data-testid="link-seeker-public-contact" className="mt-3 inline-flex max-w-full break-all font-bold text-primary underline underline-offset-4">{seeker.contact}</a>}</section></div>
        <aside className="space-y-4"><section className="rounded-2xl border border-primary/15 bg-primary/[.045] p-5"><div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><ShieldCheck size={20}/></div><h2 className="font-bold">هل هذا ملفك؟</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">أدخل رمز PIN الذي اخترته عند النشر لإدارة الملف.</p>{!unlocked ? <form onSubmit={unlock} className="mt-4 space-y-3"><label className="sr-only">رمز إدارة الملف</label><input data-testid="input-seeker-management-pin" type="password" inputMode="numeric" autoComplete="current-password" pattern="[0-9]{4}" maxLength={4} className={`${inputClass} text-center text-xl tracking-[.4em]`} value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,"").slice(0,4))}/>{error&&<p role="alert" className="text-xs font-semibold text-destructive">{error}</p>}<Button type="submit" className="w-full" data-testid="button-unlock-seeker"><LockKeyhole size={15} className="ml-2"/>إدارة الملف</Button></form> : <div className="mt-4 space-y-2"><p className="text-xs leading-5 text-primary">سيُتحقق من الرمز عند حفظ التعديلات أو الحذف.</p><Button variant="outline" className="w-full" onClick={startEdit} data-testid="button-edit-seeker"><Pencil size={15} className="ml-2"/>تعديل الملف</Button>{!deleting ? <Button variant="ghost" className="w-full text-destructive" onClick={()=>setDeleting(true)} data-testid="button-delete-seeker"><Trash2 size={15} className="ml-2"/>حذف الملف</Button> : <div className="rounded-xl border border-destructive/20 p-3"><p className="text-sm font-semibold text-destructive">حذف الملف نهائياً؟</p><div className="mt-3 flex gap-2"><Button size="sm" variant="outline" onClick={()=>setDeleting(false)}>إلغاء</Button><Button size="sm" variant="destructive" disabled={remove.isPending} onClick={deleteProfile} data-testid="button-confirm-delete-seeker">{remove.isPending?"جارٍ الحذف…":"تأكيد الحذف"}</Button></div></div>}{error&&<p role="alert" className="text-xs font-semibold text-destructive">{error}</p>}<button type="button" className="w-full pt-2 text-xs font-semibold text-muted-foreground underline" onClick={()=>{setUnlocked(false);setPin("");setError("");}} data-testid="button-reenter-seeker-pin">إعادة إدخال الرمز</button></div>}</section><div className="rounded-2xl border border-border bg-card p-5 text-sm leading-6 text-muted-foreground"><p className="font-bold text-foreground">خصوصيتك مهمة</p><p className="mt-2">رمز PIN لا يظهر للزوار. لا تشاركه مع أي شخص.</p></div></aside></div>}
    </article><ListingSafetyNotice listingType="job_seeker" listingId={seeker.id}/></div></main></Layout>;
}
