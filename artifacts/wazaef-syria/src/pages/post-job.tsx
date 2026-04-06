import { Layout } from "@/components/layout";
import { useCreateJob, useListProvinces } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Briefcase, Loader2, Send } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

const formSchema = z.object({
  title: z.string().min(5, "عنوان الوظيفة يجب أن يكون 5 أحرف على الأقل"),
  description: z.string().min(20, "يرجى كتابة وصف تفصيلي (20 حرف على الأقل)"),
  contact: z.string().min(5, "يرجى توفير معلومات التواصل (رقم هاتف أو بريد إلكتروني)"),
  provinceId: z.coerce.number().min(1, "يرجى اختيار المحافظة"),
  districtId: z.coerce.number().min(1, "يرجى اختيار المنطقة"),
  salary: z.string().optional(),
  jobType: z.string().optional(),
});

export default function PostJob() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { data: provinces, isLoading: provincesLoading } = useListProvinces();
  const createJob = useCreateJob();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      description: "",
      contact: "",
      provinceId: 0,
      districtId: 0,
      salary: "",
      jobType: "",
    },
  });

  const selectedProvinceId = form.watch("provinceId");
  const selectedProvince = provinces?.find(p => p.id === selectedProvinceId);
  const districts = selectedProvince?.districts || [];
  const hasProvinces = (provinces?.length ?? 0) > 0;

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    try {
      const result = await createJob.mutateAsync({
        data: {
          title: values.title,
          description: values.description,
          contact: values.contact,
          districtId: values.districtId,
          salary: values.salary || null,
          jobType: values.jobType || null,
        }
      });
      
      toast({
        title: "تم النشر بنجاح!",
        description: "تمت إضافة الوظيفة إلى المنصة.",
      });
      
      setLocation(`/jobs/${result.id}`);
    } catch (error) {
      toast({
        title: "حدث خطأ",
        description: "لم نتمكن من نشر الوظيفة. يرجى المحاولة مرة أخرى.",
        variant: "destructive",
      });
    }
  };

  return (
    <Layout>
      <div className="bg-muted/30 min-h-full py-12">
        <div className="container mx-auto px-4 max-w-3xl">
          <div className="text-center mb-10">
            <h1 className="text-3xl md:text-4xl font-black mb-4">أضف فرصة عمل جديدة</h1>
            <p className="text-muted-foreground text-lg">ساعد في بناء المجتمع وشارك الفرص المتاحة في منطقتك</p>
          </div>

          <Card className="border-border/50 shadow-lg">
            <CardHeader className="bg-primary/5 border-b border-border/50 pb-6 rounded-t-xl">
              <CardTitle className="text-xl flex items-center gap-2">
                <Briefcase className="text-primary" />
                تفاصيل الوظيفة
              </CardTitle>
              <CardDescription className="text-base text-foreground/70">
                يرجى تعبئة الحقول بدقة لتسهيل وصول الباحثين عن عمل.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-8">
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
                  
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-base font-bold">المسمى الوظيفي <span className="text-destructive">*</span></FormLabel>
                        <FormControl>
                          <Input placeholder="مثال: محاسب مالي، مطور واجهات، موظف مبيعات..." className="h-12" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="provinceId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-base font-bold">المحافظة <span className="text-destructive">*</span></FormLabel>
                          <FormControl>
                            <select
                              dir="rtl"
                              className="flex h-12 w-full rounded-md border border-input bg-background px-3 py-2 text-base shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                              value={field.value ? field.value.toString() : ""}
                              onChange={(event) => {
                                field.onChange(parseInt(event.target.value, 10));
                                form.setValue("districtId", 0);
                              }}
                              disabled={provincesLoading || !hasProvinces}
                            >
                              <option value="" disabled>
                                {provincesLoading
                                  ? "جاري تحميل المحافظات..."
                                  : hasProvinces
                                    ? "اختر المحافظة"
                                    : "لا توجد محافظات"}
                              </option>
                              {provinces?.map((p) => (
                                <option key={p.id} value={p.id.toString()}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                          </FormControl>
                          {!provincesLoading && !hasProvinces && (
                            <p className="text-sm text-muted-foreground">
                              لا توجد بيانات محافظات في قاعدة البيانات.
                            </p>
                          )}
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="districtId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-base font-bold">المنطقة <span className="text-destructive">*</span></FormLabel>
                          <Select 
                            onValueChange={(val) => field.onChange(parseInt(val))}
                            value={field.value ? field.value.toString() : ""}
                            disabled={!selectedProvinceId || districts.length === 0}
                          >
                            <FormControl>
                              <SelectTrigger className="h-12" dir="rtl">
                                <SelectValue placeholder={!selectedProvinceId ? "اختر المحافظة أولاً" : "اختر المنطقة"} />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent dir="rtl">
                              {districts.map((d) => (
                                <SelectItem key={d.id} value={d.id.toString()}>{d.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-base font-bold">الوصف الوظيفي والمتطلبات <span className="text-destructive">*</span></FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="اكتب تفاصيل الوظيفة، المهام، الخبرات المطلوبة، والمهارات..."
                            className="min-h-[160px] resize-y text-base" 
                            {...field} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="jobType"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-base font-bold">نوع الوظيفة (اختياري)</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger className="h-12" dir="rtl">
                                <SelectValue placeholder="دوام كامل، جزئي، عن بعد..." />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent dir="rtl">
                              <SelectItem value="دوام كامل">دوام كامل</SelectItem>
                              <SelectItem value="دوام جزئي">دوام جزئي</SelectItem>
                              <SelectItem value="عمل عن بعد">عمل عن بعد</SelectItem>
                              <SelectItem value="مستقل (Freelance)">مستقل (Freelance)</SelectItem>
                              <SelectItem value="تدريب">تدريب (Internship)</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="salary"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-base font-bold">الراتب (اختياري)</FormLabel>
                          <FormControl>
                            <Input placeholder="مثال: يحدد بعد المقابلة، أو رقم تقريبي..." className="h-12" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="contact"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-base font-bold">معلومات التواصل للتقديم <span className="text-destructive">*</span></FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="كيف يمكن للمهتمين التقديم؟ رقم هاتف، بريد إلكتروني، أو رابط..."
                            className="min-h-[100px] text-base" 
                            {...field} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="pt-4 flex justify-end">
                    <Button 
                      type="submit" 
                      size="lg" 
                      className="w-full md:w-auto px-10 h-14 text-lg font-bold rounded-xl"
                      disabled={createJob.isPending}
                    >
                      {createJob.isPending ? (
                        <>
                          <Loader2 className="ml-2 h-5 w-5 animate-spin" />
                          جاري النشر...
                        </>
                      ) : (
                        <>
                          <Send className="ml-2 h-5 w-5" />
                          انشر الوظيفة
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              </Form>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
}
