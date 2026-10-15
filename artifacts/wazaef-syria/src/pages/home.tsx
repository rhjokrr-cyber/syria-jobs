import { Layout } from "@/components/layout";
import { Link, useLocation } from "wouter";
import { useGetJobStats, useListRecentJobs, useListJobSeekers } from "@workspace/api-client-react";
import { Search, Briefcase, MapPin, Building2, Users, ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import { JobCard } from "@/components/job-card";
import { motion } from "framer-motion";
import { Skeleton } from "@/components/ui/skeleton";
import { JobSeekerCard } from "@/components/job-seeker-card";

export default function Home() {
  const [searchQuery, setSearchQuery] = useState("");
  const [browseType, setBrowseType] = useState<"jobs" | "seekers">("jobs");
  const [, setLocation] = useLocation();
  
  const { data: stats, isLoading: statsLoading, isError: statsError, refetch: refetchStats } = useGetJobStats();
  const { data: recentJobs, isLoading: jobsLoading, isError: jobsError, refetch: refetchJobs } = useListRecentJobs({ limit: 6 });
  const seekersQuery = useListJobSeekers({ limit: 6 });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setLocation(browseType === "jobs" ? `/jobs?profession=${encodeURIComponent(searchQuery.trim())}` : `/job-seekers?profession=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      setLocation(browseType === "jobs" ? "/jobs" : "/job-seekers");
    }
  };

  return (
    <Layout>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-primary/5 py-16 md:py-24">
        {/* Decorative elements */}
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-chart-2/10 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2 pointer-events-none" />
        
        <div className="container relative z-10 mx-auto px-4 max-w-4xl text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <Badge className="mb-4 text-primary bg-primary/10 hover:bg-primary/20 border-primary/20 text-sm px-4 py-1">
              منصة التوظيف الأولى محلياً
            </Badge>
            <h1 className="text-4xl md:text-6xl font-black text-foreground mb-6 leading-tight">
              ابحث عن فرصتك <br className="hidden md:block" />
              <span className="text-primary">في محافظتك</span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto leading-relaxed">
              منصة مبنية لتسهيل وصولك لأحدث الوظائف المحلية في دمشق، حلب، حمص وجميع المحافظات السورية.
            </p>
          </motion.div>

          <div className="mx-auto mb-3 flex w-fit rounded-xl border border-border bg-card p-1" role="tablist" aria-label="نوع التصفح">
            <button type="button" role="tab" aria-selected={browseType === "jobs"} data-testid="tab-home-jobs" onClick={() => setBrowseType("jobs")} className={`rounded-lg px-6 py-2 text-sm font-bold transition ${browseType === "jobs" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>وظائف</button>
            <button type="button" role="tab" aria-selected={browseType === "seekers"} data-testid="tab-home-seekers" onClick={() => setBrowseType("seekers")} className={`rounded-lg px-6 py-2 text-sm font-bold transition ${browseType === "seekers" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>باحثون عن عمل</button>
          </div>
          <motion.form 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            onSubmit={handleSearch} 
            className="flex flex-col sm:flex-row gap-3 max-w-2xl mx-auto bg-background p-2 rounded-2xl shadow-xl border border-border/50"
          >
            <div className="relative flex-1 flex items-center">
              <Search className="absolute right-4 text-muted-foreground w-5 h-5" />
                <Input 
                  data-testid="input-home-search"
                type="text" 
                placeholder={browseType === "jobs" ? "ابحث عن مهنة أو مسمى وظيفي..." : "ابحث عن مهنة أو مهارة..."} 
                className="pl-4 pr-12 h-14 bg-transparent border-0 focus-visible:ring-0 text-lg shadow-none"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <Button type="submit" size="lg" className="h-14 px-8 rounded-xl text-lg font-bold w-full sm:w-auto">
              بحث
            </Button>
          </motion.form>

          {/* Stats quick view */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="mt-12 flex flex-wrap justify-center gap-8 md:gap-16 text-muted-foreground"
          >
          {statsLoading ? (
              <div className="flex justify-center gap-8 w-full"><Skeleton className="h-8 w-24" /><Skeleton className="h-8 w-24" /></div>
            ) : statsError ? (
              <div role="alert" className="w-full text-center text-sm text-destructive">تعذّر تحميل الإحصاءات. <button type="button" className="underline" onClick={() => refetchStats()}>إعادة المحاولة</button></div>
            ) : (
              <>
                <div className="flex flex-col items-center">
                  <span className="text-3xl font-black text-foreground">{stats?.totalJobs || 0}</span>
                  <span className="text-sm">وظيفة متاحة</span>
                </div>
                <div className="flex flex-col items-center">
                  <span className="text-3xl font-black text-foreground">{stats?.totalProvinces || 0}</span>
                  <span className="text-sm">محافظة مغطاة</span>
                </div>
                <div className="flex flex-col items-center">
                  <span className="text-3xl font-black text-foreground">+{stats?.recentCount || 0}</span>
                  <span className="text-sm">وظيفة أضيفت مؤخراً</span>
                </div>
              </>
            )}
          </motion.div>
        </div>
      </section>

      {/* Provinces section */}
      <section className="py-16 bg-background border-t border-border/50">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="flex items-center justify-between mb-10">
            <div>
              <h2 className="text-3xl font-bold text-foreground mb-2">الوظائف حسب المحافظة</h2>
              <p className="text-muted-foreground">تصفح الفرص المتاحة في محافظتك</p>
            </div>
            <Link href="/jobs">
              <Button variant="outline" className="hidden md:flex gap-2">
                عرض كل الوظائف <ChevronLeft size={16} />
              </Button>
            </Link>
          </div>

          {statsLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
            </div>
          ) : statsError ? (
            <div role="alert" className="rounded-xl border border-destructive/20 bg-card p-6 text-center"><p className="text-sm text-destructive">تعذّر تحميل المحافظات</p><Button variant="outline" className="mt-3" onClick={() => refetchStats()}>إعادة المحاولة</Button></div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {stats?.jobsByProvince?.slice(0, 8).map((prov, i) => (
                <Link key={prov.provinceName} href={`/jobs?province=${encodeURIComponent(prov.provinceName)}`}>
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.3, delay: i * 0.05 }}
                    className="bg-card border hover:border-primary/40 hover:shadow-md transition-all p-6 rounded-2xl flex flex-col items-center text-center group cursor-pointer"
                  >
                    <div className="w-12 h-12 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                      <MapPin size={24} />
                    </div>
                    <h3 className="font-bold text-lg mb-1">{prov.provinceName}</h3>
                    <span className="text-muted-foreground text-sm">{prov.count} وظيفة</span>
                  </motion.div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recent marketplace browse */}
      <section className="py-16 bg-muted/30 border-t border-border/50">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-foreground mb-3">{browseType === "jobs" ? "أحدث الفرص الوظيفية" : "أشخاص جاهزون للعمل"}</h2>
            <p className="text-muted-foreground">{browseType === "jobs" ? "فرص جديدة تنتظرك، سارع بالتقديم" : "تعرّف إلى أصحاب الخبرة في محافظتك"}</p>
          </div>

          {browseType === "seekers" ? (seekersQuery.isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">{[1,2,3].map(i => <Skeleton key={i} className="h-64 w-full rounded-xl" />)}</div>
          ) : seekersQuery.isError ? (
            <div className="rounded-2xl border border-destructive/20 bg-card p-8 text-center"><p className="font-bold">تعذّر تحميل ملفات الباحثين</p><Button variant="outline" className="mt-4" onClick={() => seekersQuery.refetch()}>إعادة المحاولة</Button></div>
          ) : seekersQuery.data?.jobSeekers?.length ? (
            <><div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">{seekersQuery.data.jobSeekers.map((seeker, index) => <JobSeekerCard key={seeker.id} seeker={seeker} index={index}/>)}</div><div className="mt-12 text-center"><Link href="/job-seekers"><Button size="lg" className="rounded-full px-8">تصفح الباحثين عن عمل</Button></Link></div></>
          ) : <div className="rounded-2xl border border-dashed bg-background py-12 text-center text-muted-foreground">لا توجد ملفات باحثين حالياً</div>) : jobsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} className="h-64 w-full rounded-xl" />)}
            </div>
          ) : jobsError ? (
            <div role="alert" className="rounded-xl border border-destructive/20 bg-background p-8 text-center"><p className="font-bold">تعذّر تحميل أحدث الوظائف</p><Button variant="outline" className="mt-4" onClick={() => refetchJobs()}>إعادة المحاولة</Button></div>
          ) : recentJobs && recentJobs.length > 0 ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {recentJobs.map((job, index) => (
                  <JobCard key={job.id} job={job} index={index} />
                ))}
              </div>
              <div className="mt-12 text-center">
                <Link href="/jobs">
                  <Button size="lg" className="rounded-full px-8">
                    تصفح المزيد من الوظائف
                  </Button>
                </Link>
              </div>
            </>
          ) : (
            <div className="text-center py-12 bg-background rounded-2xl border border-dashed">
              <Briefcase className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
              <h3 className="text-lg font-medium">لا توجد وظائف حالياً</h3>
              <p className="text-muted-foreground mt-1">كن أول من ينشر فرصة عمل!</p>
              <Link href="/post-job" className="mt-6 inline-block">
                <Button variant="outline">إضافة وظيفة جديدة</Button>
              </Link>
            </div>
          )}
        </div>
      </section>
    </Layout>
  );
}