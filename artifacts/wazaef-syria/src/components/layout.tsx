import { Link } from "wouter";
import { Briefcase, PlusCircle, ShieldCheck, X, Users } from "lucide-react";
import { useState } from "react";

export function Layout({ children }: { children: React.ReactNode }) {
  const [chooserOpen, setChooserOpen] = useState(false);
  return (
    <div className="min-h-[100dvh] flex flex-col bg-background text-foreground">
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-primary-foreground group-hover:scale-105 transition-transform duration-300">
              <Briefcase size={22} strokeWidth={2.5} />
            </div>
            <span className="font-bold text-xl tracking-tight text-primary">وظائف سوريا</span>
          </Link>
          <nav className="flex items-center gap-4 sm:gap-6">
            <Link href="/jobs" className="text-muted-foreground hover:text-foreground font-medium transition-colors">
              تصفح الوظائف
            </Link>
            <Link href="/job-seekers" data-testid="link-browse-seekers" className="hidden md:inline text-muted-foreground hover:text-foreground font-medium transition-colors">
              باحثون عن عمل
            </Link>
            <Link href="/saved" data-testid="link-saved-jobs" className="hidden text-muted-foreground transition-colors hover:text-foreground lg:inline">
              المحفوظات
            </Link>
            <Link href="/my-listings" data-testid="link-my-listings" className="hidden text-muted-foreground transition-colors hover:text-foreground lg:inline">
              إعلاناتي
            </Link>
            <button type="button" data-testid="button-add-listing-desktop" onClick={() => setChooserOpen(true)} className="hidden sm:flex items-center gap-2 bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-lg font-medium transition-all hover-elevate">
              <PlusCircle size={18} />
              <span>أضف إعلاناً</span>
            </button>
            <Link href="/admin" className="hidden items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary sm:flex" aria-label="لوحة الإدارة">
              <ShieldCheck size={15} />
              الإدارة
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">
        {children}
      </main>
      <footer className="border-t bg-card text-card-foreground mt-auto py-8">
        <div className="container mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Briefcase size={20} />
            <span className="font-semibold">وظائف سوريا</span>
          </div>
          <p className="text-sm text-muted-foreground">
            منصة مبنية لتسهيل التوظيف في المحافظات السورية. جميع الحقوق محفوظة &copy; {new Date().getFullYear()}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 text-sm font-semibold text-muted-foreground">
            <Link href="/saved" className="hover:text-primary">المحفوظات</Link>
            <Link href="/my-listings" className="hover:text-primary">إعلاناتي</Link>
            <Link href="/admin" className="hover:text-primary">الإدارة</Link>
          </div>
        </div>
      </footer>
      
      {/* Mobile Sticky FAB for adding a job */}
      <div className="sm:hidden fixed bottom-6 left-6 z-50">
        <button type="button" data-testid="button-add-listing-mobile" aria-label="إضافة إعلان" onClick={() => setChooserOpen(true)} className="flex items-center justify-center w-14 h-14 bg-primary text-primary-foreground rounded-full shadow-lg hover:bg-primary/90 transition-transform active:scale-95">
          <PlusCircle size={24} />
        </button>
      </div>
      {chooserOpen && <div dir="rtl" className="fixed inset-0 z-[100] flex items-end justify-center bg-foreground/35 p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="listing-choice-title" data-testid="dialog-listing-choice">
        <div className="w-full max-w-md rounded-[1.5rem] border border-border bg-card p-6 shadow-2xl">
          <div className="mb-5 flex items-start justify-between"><div><p className="text-xs font-bold tracking-widest text-primary">وظائف سوريا</p><h2 id="listing-choice-title" className="mt-2 text-xl font-bold">ما الذي تبحث عنه؟</h2></div><button type="button" aria-label="إغلاق" data-testid="button-close-listing-choice" onClick={() => setChooserOpen(false)} className="rounded-lg p-2 text-muted-foreground hover:bg-muted"><X size={18}/></button></div>
          <div className="grid gap-3">
            <Link href="/post-job" data-testid="link-choice-employer" onClick={() => setChooserOpen(false)} className="flex items-center gap-4 rounded-2xl border border-border p-4 transition hover:border-primary/40 hover:bg-primary/[.035]"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Briefcase size={20}/></span><span><strong className="block">أبحث عن موظفين</strong><small className="text-muted-foreground">انشر فرصة عمل</small></span></Link>
            <Link href="/post-job-seeker" data-testid="link-choice-seeker" onClick={() => setChooserOpen(false)} className="flex items-center gap-4 rounded-2xl border border-border p-4 transition hover:border-primary/40 hover:bg-primary/[.035]"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-secondary text-primary"><Users size={20}/></span><span><strong className="block">أبحث عن عمل</strong><small className="text-muted-foreground">أنشئ ملفك المهني</small></span></Link>
          </div>
        </div>
      </div>}
    </div>
  );
}
