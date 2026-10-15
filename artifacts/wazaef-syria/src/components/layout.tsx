import { Link } from "wouter";
import { Briefcase, PlusCircle, ShieldCheck } from "lucide-react";

export function Layout({ children }: { children: React.ReactNode }) {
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
            <Link href="/post-job" className="hidden sm:flex items-center gap-2 bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-lg font-medium transition-all hover-elevate">
              <PlusCircle size={18} />
              <span>أضف وظيفة</span>
            </Link>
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
          <Link href="/admin" className="text-sm font-semibold text-muted-foreground hover:text-primary">الإدارة</Link>
        </div>
      </footer>
      
      {/* Mobile Sticky FAB for adding a job */}
      <div className="sm:hidden fixed bottom-6 right-6 z-50">
        <Link href="/post-job" className="flex items-center justify-center w-14 h-14 bg-primary text-primary-foreground rounded-full shadow-lg hover:bg-primary/90 transition-transform active:scale-95">
          <PlusCircle size={24} />
        </Link>
      </div>
    </div>
  );
}
