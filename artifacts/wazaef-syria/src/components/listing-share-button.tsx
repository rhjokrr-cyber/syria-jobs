import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

type ListingShareButtonProps = {
  title: string;
  description: string;
  path: string;
  className?: string;
};

async function copyToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const input = document.createElement("textarea");
  input.value = text;
  input.setAttribute("readonly", "");
  input.style.position = "fixed";
  input.style.opacity = "0";
  document.body.appendChild(input);
  input.select();
  const copied = document.execCommand("copy");
  input.remove();
  if (!copied) throw new Error("Clipboard copy failed");
}

export function ListingShareButton({
  title,
  description,
  path,
  className,
}: ListingShareButtonProps) {
  const { toast } = useToast();

  const share = async () => {
    const url = new URL(path, window.location.origin).toString();
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text: description, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        toast({ title: "تعذّرت المشاركة", description: "حاول نسخ الرابط بدلاً من ذلك.", variant: "destructive" });
        return;
      }
    }

    try {
      await copyToClipboard(url);
      toast({ title: "تم نسخ رابط الإعلان" });
    } catch {
      toast({ title: "تعذّر نسخ الرابط", description: "انسخ الرابط من شريط العنوان.", variant: "destructive" });
    }
  };

  return (
    <Button type="button" variant="outline" className={className} onClick={() => void share()}>
      <Share2 size={16} className="ml-2" aria-hidden="true" />
      مشاركة
    </Button>
  );
}
