import { Heart } from "lucide-react";
import { useSavedJobs } from "@/hooks/use-saved-jobs";
import { useToast } from "@/hooks/use-toast";

export function SaveJobButton({
  jobId,
  title,
  className = "",
}: {
  jobId: number;
  title: string;
  className?: string;
}) {
  const { isSaved, toggleSavedJob } = useSavedJobs();
  const { toast } = useToast();
  const saved = isSaved(jobId);

  const toggle = () => {
    toggleSavedJob(jobId);
    toast({
      title: saved ? "أزيلت الوظيفة من المحفوظات" : "حُفظت الوظيفة",
      description: saved ? undefined : "يمكنك الرجوع إليها من صفحة المحفوظات.",
    });
  };

  return (
    <button
      type="button"
      aria-label={saved ? `إزالة ${title} من المحفوظات` : `حفظ ${title}`}
      aria-pressed={saved}
      title={saved ? "إزالة من المحفوظات" : "حفظ الوظيفة"}
      onClick={toggle}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-sm transition hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${saved ? "text-primary" : ""} ${className}`}
      data-testid={`button-save-job-${jobId}`}
    >
      <Heart size={18} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
    </button>
  );
}
