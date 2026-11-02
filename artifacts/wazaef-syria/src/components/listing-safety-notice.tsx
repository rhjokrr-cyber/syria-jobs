import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getListAdminReportsQueryKey,
  getListJobsQueryKey,
  getListJobSeekersQueryKey,
  getListRecentJobsQueryKey,
  useCreateListingReport,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Flag } from "lucide-react";

type ListingType = "job" | "job_seeker";
type ReportReason =
  | "fraud"
  | "money_request"
  | "abusive_content"
  | "incorrect_information"
  | "duplicate";

const reasons: { value: ReportReason; label: string }[] = [
  { value: "fraud", label: "احتيال" },
  { value: "money_request", label: "طلب مال" },
  { value: "abusive_content", label: "محتوى مسيء" },
  { value: "incorrect_information", label: "معلومات خاطئة" },
  { value: "duplicate", label: "مكرر" },
];

function getHttpStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null || !("status" in error)) {
    return undefined;
  }
  const status = Number((error as { status?: unknown }).status);
  return Number.isFinite(status) ? status : undefined;
}

export function ListingSafetyNotice({
  listingType,
  listingId,
}: {
  listingType: ListingType;
  listingId: number;
}) {
  const queryClient = useQueryClient();
  const createReport = useCreateListingReport();
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("fraud");
  const [message, setMessage] = useState("");
  const [wasHidden, setWasHidden] = useState(false);

  const submitReport = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");
    try {
      const result = await createReport.mutateAsync({
        data: { listingType, listingId, reason },
      });
      setWasHidden(result.isHidden);
      setMessage(
        result.isHidden
          ? "تم استلام البلاغات وإخفاء الإعلان تلقائياً لمراجعته."
          : "تم إرسال البلاغ. شكراً لمساعدتنا في مراجعة الإعلان.",
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getListRecentJobsQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getListJobSeekersQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getListAdminReportsQueryKey() }),
      ]);
      setIsOpen(false);
    } catch (error) {
      const status = getHttpStatus(error);
      setMessage(
        status === 409
          ? "سبق أن أبلغت عن هذا الإعلان من هذا الجهاز."
          : "تعذّر إرسال البلاغ الآن. حاول مرة أخرى.",
      );
    }
  };

  return (
    <section className="mt-5 space-y-3" aria-label="إرشادات السلامة والإبلاغ">
      <div className="flex items-start gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/[.07] p-4 text-sm leading-7 text-amber-950 dark:text-amber-100">
        <AlertTriangle size={19} className="mt-1 shrink-0 text-amber-600" />
        <p>
          لا تدفع أي مبلغ مقابل الحصول على وظيفة. إذا طُلب منك مال، أبلغ عن
          الإعلان.
        </p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4">
        {!isOpen ? (
          <Button
            type="button"
            variant="outline"
            className="rounded-xl"
            onClick={() => {
              setMessage("");
              setWasHidden(false);
              setIsOpen(true);
            }}
            data-testid={`button-report-${listingType}-${listingId}`}
          >
            <Flag size={16} className="ml-2" />
            إبلاغ عن إعلان
          </Button>
        ) : (
          <form onSubmit={submitReport} className="space-y-3">
            <label
              className="block text-sm font-bold"
              htmlFor={`report-reason-${listingType}-${listingId}`}
            >
              اختر سبب الإبلاغ
            </label>
            <select
              id={`report-reason-${listingType}-${listingId}`}
              className="w-full rounded-xl border border-input bg-card px-4 py-3"
              value={reason}
              onChange={(event) => setReason(event.target.value as ReportReason)}
            >
              {reasons.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
            {message && (
              <p role="status" className="text-sm font-semibold text-destructive">
                {message}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                className="rounded-xl"
                disabled={createReport.isPending}
                data-testid={`button-submit-report-${listingType}-${listingId}`}
              >
                {createReport.isPending ? "جارٍ الإرسال…" : "إرسال البلاغ"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="rounded-xl"
                onClick={() => {
                  setIsOpen(false);
                  setMessage("");
                }}
              >
                إلغاء
              </Button>
            </div>
          </form>
        )}
        {!isOpen && message && (
          <p
            role="status"
            className={`mt-3 text-sm font-semibold ${
              wasHidden ? "text-amber-700" : "text-primary"
            }`}
          >
            {message}
          </p>
        )}
      </div>
    </section>
  );
}
