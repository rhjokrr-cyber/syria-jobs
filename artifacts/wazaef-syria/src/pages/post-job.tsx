import { useState, type FormEvent } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  getGetJobStatsQueryKey,
  getListAdminJobsQueryKey,
  getListJobsQueryKey,
  getListRecentJobsQueryKey,
  useCreateJob,
  useListProvinces,
} from "@workspace/api-client-react";
import type { ListingCategory } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { ArrowRight, BriefcaseBusiness, Check, CircleHelp, LockKeyhole, MapPin, ShieldCheck } from "lucide-react";
import { LISTING_CATEGORIES } from "@/lib/listing-categories";
import { normalizeSyrianMobileNumber } from "@/lib/syrian-phone";

const inputClass = "w-full rounded-xl border border-input bg-card px-4 py-3 text-base outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15";
const labelClass = "mb-2 block text-sm font-bold text-foreground";

export default function PostJob() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const createJob = useCreateJob();
  const provincesQuery = useListProvinces();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [contact, setContact] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [category, setCategory] = useState("");
  const [provinceId, setProvinceId] = useState("");
  const [districtId, setDistrictId] = useState("");
  const [salary, setSalary] = useState("");
  const [jobType, setJobType] = useState("");
  const [pin, setPin] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [formError, setFormError] = useState("");

  const selectedProvince = provincesQuery.data?.find((province) => province.id === Number(provinceId));
  const districts = selectedProvince?.districts ?? [];

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    if (!title.trim() || title.trim().length < 5) return setFormError("اكتب مسمى وظيفياً واضحاً لا يقل عن ٥ أحرف.");
    if (description.trim().length < 20) return setFormError("أضف وصفاً من ٢٠ حرفاً على الأقل ليساعد الباحثين على فهم الفرصة.");
    if (contact.trim().length < 5) return setFormError("أضف وسيلة تواصل صحيحة للتقديم.");
    const normalizedWhatsapp = normalizeSyrianMobileNumber(whatsappNumber);
    if (!normalizedWhatsapp) return setFormError("أدخل رقم واتساب سورياً صحيحاً، مثل 09xxxxxxxx أو +9639xxxxxxxx.");
    if (!districtId) return setFormError("اختر المحافظة والمنطقة التي تتوفر فيها الوظيفة.");
    if (!/^\d{4}$/.test(pin)) return setFormError("رمز الإدارة يجب أن يتكوّن من أربعة أرقام.");

    try {
      const job = await createJob.mutateAsync({
        data: {
          title: title.trim(),
          description: description.trim(),
          contact: contact.trim(),
          whatsappNumber: normalizedWhatsapp,
          districtId: Number(districtId),
          salary: salary.trim() || null,
          jobType: jobType || null,
          category: category ? category as ListingCategory : null,
          pin,
          honeypot,
        },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getListRecentJobsQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetJobStatsQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getListAdminJobsQueryKey() }),
      ]);
      toast({ title: "تم نشر الفرصة", description: "أصبحت الوظيفة متاحة لمدة 30 يوماً." });
      setLocation(`/job/${job.id}`);
    } catch (error) {
      const status = typeof error === "object" && error !== null && "status" in error
        ? Number((error as { status?: unknown }).status)
        : undefined;
      setFormError(status === 429
        ? "وصلت إلى الحد اليومي لنشر الإعلانات (5 إعلانات). حاول مجدداً غداً."
        : "تعذّر نشر الوظيفة الآن. تحقق من اتصالك ثم حاول مرة أخرى.");
    }
  };

  return (
    <Layout>
      <div dir="rtl" className="min-h-full bg-[linear-gradient(145deg,hsl(var(--background)),hsl(var(--secondary)/.45))] py-8 md:py-14">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:px-6">
          <section className="overflow-hidden rounded-[1.75rem] border border-border bg-card shadow-[0_24px_70px_-44px_hsl(var(--foreground)/.28)]">
            <div className="relative overflow-hidden bg-primary px-6 py-8 text-primary-foreground md:px-10 md:py-10">
              <div className="absolute -left-12 -top-24 h-64 w-64 rounded-full border border-white/10" />
              <div className="absolute -left-2 -top-14 h-44 w-44 rounded-full border border-white/10" />
              <div className="relative flex items-start gap-4">
                <div className="rounded-2xl bg-white/10 p-3"><BriefcaseBusiness size={25} /></div>
                <div>
                  <p className="mb-2 text-xs font-bold tracking-[.16em] text-white/65">مساحة أصحاب العمل</p>
                  <h1 className="text-2xl font-bold leading-tight md:text-3xl">انشر فرصة تستحق أن تُرى</h1>
                  <p className="mt-3 max-w-xl text-sm leading-7 text-white/75">أضف التفاصيل الأساسية، وسنصل بها إلى الباحثين عن عمل في محافظات سوريا.</p>
                </div>
              </div>
              <div className="relative mt-7 flex items-center gap-2 text-xs font-semibold text-white/80">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15">١</span>
                <span>التفاصيل</span><span className="h-px w-8 bg-white/30" />
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15">٢</span>
                <span>رمز الإدارة</span><span className="h-px w-8 bg-white/30" />
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15"><Check size={13} /></span>
                <span>نشر</span>
              </div>
            </div>

            <form onSubmit={submit} className="space-y-7 p-5 md:p-9">
              <div className="absolute left-[-10000px] top-auto h-px w-px overflow-hidden" aria-hidden="true">
                <label htmlFor="job-website">اترك هذا الحقل فارغاً</label>
                <input id="job-website" name="honeypot" value={honeypot} onChange={(event) => setHoneypot(event.target.value)} tabIndex={-1} autoComplete="off" />
              </div>
              <div>
                <div className="mb-5 flex items-center justify-between border-b border-border pb-3">
                  <h2 className="text-lg font-bold">تفاصيل الفرصة</h2>
                  <span className="text-xs text-muted-foreground">الحقول بعلامة * مطلوبة</span>
                </div>
                <label className={labelClass} htmlFor="job-title">المسمى الوظيفي <span className="text-destructive">*</span></label>
                <input id="job-title" data-testid="input-job-title" className={inputClass} placeholder="مثال: محاسب، فني صيانة، معلمة لغة عربية" value={title} onChange={(event) => setTitle(event.target.value)} required minLength={5} />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="province">المحافظة <span className="text-destructive">*</span></label>
                  <select id="province" data-testid="select-province" className={inputClass} value={provinceId} onChange={(event) => { setProvinceId(event.target.value); setDistrictId(""); }} disabled={provincesQuery.isLoading || !provincesQuery.data?.length} required>
                    <option value="">{provincesQuery.isLoading ? "جارٍ تحميل المحافظات…" : "اختر المحافظة"}</option>
                    {provincesQuery.data?.map((province) => <option key={province.id} value={province.id}>{province.name}</option>)}
                  </select>
                  {provincesQuery.isError && <button type="button" onClick={() => provincesQuery.refetch()} className="mt-2 text-sm font-semibold text-destructive">تعذّر تحميل المحافظات — أعد المحاولة</button>}
                </div>
                <div>
                  <label className={labelClass} htmlFor="district">المنطقة <span className="text-destructive">*</span></label>
                  <select id="district" data-testid="select-district" className={inputClass} value={districtId} onChange={(event) => setDistrictId(event.target.value)} disabled={!provinceId || !districts.length} required>
                    <option value="">{provinceId ? "اختر المنطقة" : "اختر المحافظة أولاً"}</option>
                    {districts.map((district) => <option key={district.id} value={district.id}>{district.name}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="job-category">التصنيف</label>
                  <select id="job-category" data-testid="select-job-category" className={inputClass} value={category} onChange={(event) => setCategory(event.target.value)}>
                    <option value="">بدون تصنيف</option>
                    {LISTING_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelClass} htmlFor="job-whatsapp">رقم واتساب سورياً <span className="text-destructive">*</span></label>
                  <input id="job-whatsapp" data-testid="input-job-whatsapp" type="tel" inputMode="tel" autoComplete="tel" className={inputClass} placeholder="09xxxxxxxx أو +9639xxxxxxxx" value={whatsappNumber} onChange={(event) => setWhatsappNumber(event.target.value)} required />
                  <p className="mt-1 text-xs text-muted-foreground">سيظهر زر «تواصل عبر واتساب» للزوار.</p>
                </div>
              </div>

              <div>
                <label className={labelClass} htmlFor="description">وصف الوظيفة <span className="text-destructive">*</span></label>
                <textarea id="description" data-testid="input-job-description" className={`${inputClass} min-h-36 resize-y leading-7`} placeholder="اشرح المهام اليومية، الخبرات المطلوبة، وساعات العمل…" value={description} onChange={(event) => setDescription(event.target.value)} required minLength={20} />
                <p className="mt-1 text-left text-xs text-muted-foreground">{description.length} حرف</p>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="job-type">نوع الدوام</label>
                  <select id="job-type" data-testid="select-job-type" className={inputClass} value={jobType} onChange={(event) => setJobType(event.target.value)}>
                    <option value="">غير محدد</option>
                    <option value="دوام كامل">دوام كامل</option>
                    <option value="دوام جزئي">دوام جزئي</option>
                    <option value="عمل عن بعد">عمل عن بعد</option>
                    <option value="عمل حر">عمل حر</option>
                    <option value="تدريب">تدريب</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass} htmlFor="salary">الراتب</label>
                  <input id="salary" data-testid="input-salary" className={inputClass} placeholder="مثال: ٣,٥٠٠,٠٠٠ ل.س أو يحدد لاحقاً" value={salary} onChange={(event) => setSalary(event.target.value)} />
                </div>
              </div>

              <div>
                <label className={labelClass} htmlFor="contact">طريقة التقديم والتواصل <span className="text-destructive">*</span></label>
                <textarea id="contact" data-testid="input-contact" className={`${inputClass} min-h-24 resize-y leading-7`} placeholder="رقم هاتف، بريد إلكتروني، أو تفاصيل التقديم…" value={contact} onChange={(event) => setContact(event.target.value)} required minLength={5} />
              </div>

              <div className="rounded-2xl border border-primary/15 bg-primary/[.045] p-5">
                <div className="mb-4 flex items-start gap-3">
                  <div className="rounded-xl bg-primary/10 p-2 text-primary"><LockKeyhole size={18} /></div>
                  <div>
                    <h2 className="font-bold">رمز إدارة الوظيفة</h2>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">أنشئ رمزاً من ٤ أرقام واحتفظ به. ستحتاج إليه لتعديل الإعلان أو حذفه لاحقاً.</p>
                  </div>
                </div>
                <label className={labelClass} htmlFor="job-pin">رمز PIN من أربعة أرقام <span className="text-destructive">*</span></label>
                <input id="job-pin" data-testid="input-job-pin" className={`${inputClass} max-w-[220px] text-center text-xl tracking-[.45em]`} type="password" inputMode="numeric" autoComplete="new-password" pattern="[0-9]{4}" maxLength={4} placeholder="••••" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 4))} required aria-describedby="pin-help" />
                <p id="pin-help" className="mt-2 flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck size={14} /> لا يظهر الرمز في الإعلان ولا يمكن استعادته.</p>
              </div>

              {formError && <div role="alert" data-testid="status-post-error" className="rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm font-semibold text-destructive">{formError}</div>}
              <div className="flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
                <p className="flex items-center gap-2 text-xs leading-5 text-muted-foreground"><MapPin size={15} /> راجع الموقع والتواصل قبل النشر.</p>
                <Button type="submit" data-testid="button-publish-job" disabled={createJob.isPending || provincesQuery.isLoading} className="h-12 rounded-xl px-7 text-base font-bold">
                  {createJob.isPending ? "جارٍ نشر الوظيفة…" : "نشر الوظيفة"}
                  {!createJob.isPending && <ArrowRight className="mr-2 h-4 w-4 rotate-180" />}
                </Button>
              </div>
            </form>
          </section>

          <aside className="space-y-4">
            <div className="rounded-[1.5rem] border border-border bg-card p-6">
              <div className="mb-4 inline-flex rounded-xl bg-accent p-3 text-accent-foreground"><ShieldCheck size={22} /></div>
              <h2 className="text-lg font-bold">نشر موثوق وواضح</h2>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">كل إعلان يحتوي على طريقة تواصل مباشرة، وموقع واضح، ورمز سري يحمي صلاحية إدارته.</p>
              <div className="my-5 h-px bg-border" />
              <div className="flex gap-3 text-sm leading-6 text-muted-foreground"><CircleHelp size={17} className="mt-1 shrink-0 text-primary" /><span>لا تضع بيانات حساسة أو تطلب رسوماً من المتقدمين.</span></div>
            </div>
            <div className="rounded-[1.5rem] bg-secondary/70 p-6">
              <p className="text-xs font-bold tracking-widest text-primary">تذكير سريع</p>
              <p className="mt-3 text-sm leading-7 text-foreground/80">الإعلان الدقيق يجذب طلبات أفضل. أضف المتطلبات والراتب إن أمكن.</p>
            </div>
          </aside>
        </div>
      </div>
    </Layout>
  );
}
