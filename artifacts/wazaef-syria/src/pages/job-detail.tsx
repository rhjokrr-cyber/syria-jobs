import { Layout } from "@/components/layout";
import { useGetJob, useDeleteJob, getGetJobQueryKey } from "@workspace/api-client-react";
import { useLocation, useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronRight, MapPin, Clock, Briefcase, Phone, Mail, FileText, Trash2, CalendarDays } from "lucide-react";
import { format } from "date-fns";
import { ar } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function JobDetail() {
  const params = useParams();
  const id = parseInt(params.id || "0", 10);
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const { data: job, isLoading, error } = useGetJob(id, {
    query: {
      queryKey: getGetJobQueryKey(id),
      enabled: !isNaN(id) && id > 0,
      retry: false
    }
  });

  const deleteMutation = useDeleteJob();

  if (error) {
    return (
      <Layout>
        <div className="container mx-auto px-4 max-w-4xl py-24 text-center">
          <h2 className="text-2xl font-bold mb-4">عذراً، لم يتم العثور على الوظيفة</h2>
          <Button onClick={() => setLocation("/jobs")}>العودة للوظائف</Button>
        </div>
      </Layout>
    );
  }

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync({ id });
      toast({
        title: "تم الحذف",
        description: "تم حذف الوظيفة بنجاح",
      });
      setLocation("/jobs");
    } catch (e) {
      toast({
        title: "خطأ",
        description: "حدث خطأ أثناء حذف الوظيفة",
        variant: "destructive"
      });
    }
  };

  const renderContent = () => {
    if (isLoading || !job) {
      return (
        <div className="space-y-6">
          <Skeleton className="h-12 w-3/4" />
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-40 w-full" />
        </div>
      );
    }

    return (
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-black text-foreground mb-4 leading-tight">{job.title}</h1>
            <div className="flex flex-wrap gap-4 text-muted-foreground text-sm font-medium">
              <div className="flex items-center gap-1.5">
                <MapPin size={18} className="text-primary" />
                <span>{job.provinceName}، {job.districtName}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CalendarDays size={18} className="text-primary" />
                <span>نُشرت في {format(new Date(job.createdAt), "dd MMMM yyyy", { locale: ar })}</span>
              </div>
            </div>
          </div>
          
          <div className="flex flex-wrap gap-2">
            {job.jobType && (
              <Badge className="bg-secondary text-secondary-foreground hover:bg-secondary text-base px-3 py-1 font-normal">
                <Briefcase size={16} className="ml-2 inline" />
                {job.jobType}
              </Badge>
            )}
            {job.salary && (
              <Badge variant="outline" className="border-primary text-primary text-base px-3 py-1 font-normal">
                {job.salary}
              </Badge>
            )}
          </div>
        </div>

        <Separator />

        <div>
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
            <FileText size={20} className="text-primary" />
            وصف الوظيفة والمتطلبات
          </h2>
          <div className="prose prose-neutral max-w-none prose-p:leading-loose text-foreground/90 whitespace-pre-wrap font-medium">
            {job.description}
          </div>
        </div>

        <Card className="bg-muted/30 border-dashed border-2">
          <CardContent className="p-6">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Phone size={20} className="text-primary" />
              كيفية التقديم والتواصل
            </h3>
            <p className="text-foreground whitespace-pre-wrap leading-relaxed">
              {job.contact}
            </p>
          </CardContent>
        </Card>

        <div className="flex justify-end pt-8 border-t border-border mt-8">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" className="text-destructive border-destructive hover:bg-destructive hover:text-white">
                <Trash2 size={16} className="ml-2" />
                حذف الوظيفة
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent dir="rtl">
              <AlertDialogHeader>
                <AlertDialogTitle>هل أنت متأكد؟</AlertDialogTitle>
                <AlertDialogDescription>
                  هذا الإجراء لا يمكن التراجع عنه. سيتم حذف الوظيفة نهائياً من المنصة.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="gap-2 sm:gap-0">
                <AlertDialogCancel>إلغاء</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete} className="bg-destructive text-white hover:bg-destructive/90">
                  نعم، احذف الوظيفة
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    );
  };

  return (
    <Layout>
      <div className="bg-background min-h-full">
        {/* Header bar */}
        <div className="bg-muted border-b">
          <div className="container mx-auto px-4 py-4 max-w-4xl flex items-center">
            <Button variant="ghost" onClick={() => window.history.back()} className="text-muted-foreground hover:text-foreground hover:bg-muted-foreground/10 px-2">
              <ChevronRight size={20} className="ml-1" />
              رجوع
            </Button>
          </div>
        </div>

        <div className="container mx-auto px-4 max-w-4xl py-12">
          {renderContent()}
        </div>
      </div>
    </Layout>
  );
}
