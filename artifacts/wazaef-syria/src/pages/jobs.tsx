import { Layout } from "@/components/layout";
import { useListJobs, useListProvinces } from "@workspace/api-client-react";
import { useLocation, useSearch } from "wouter";
import { JobCard } from "@/components/job-card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Filter, X, Loader2, Frown } from "lucide-react";
import { useState, useEffect } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { LISTING_CATEGORIES } from "@/lib/listing-categories";
import type { ListingCategory } from "@workspace/api-client-react";

export default function Jobs() {
  const searchString = useSearch();
  const searchParams = new URLSearchParams(searchString);
  const [, setLocation] = useLocation();

  const [search, setSearch] = useState(searchParams.get("profession") || searchParams.get("search") || "");
  const [province, setProvince] = useState(searchParams.get("province") || "all");
  const [district, setDistrict] = useState(searchParams.get("district") || "all");
  const [category, setCategory] = useState(searchParams.get("category") || "all");

  const { data: provincesData } = useListProvinces();
  
  const queryParams = {
    ...(search && { profession: search }),
    ...(province && province !== "all" && { province }),
    ...(district && district !== "all" && { district }),
    ...(category !== "all" && { category: category as ListingCategory })
  };

  const { data, isLoading, isError, refetch } = useListJobs(queryParams);

  // Sync state with URL params
  useEffect(() => {
    const params = new URLSearchParams();
    if (search) params.set("profession", search);
    if (province && province !== "all") params.set("province", province);
    if (district && district !== "all") params.set("district", district);
    if (category !== "all") params.set("category", category);
    
    const qs = params.toString();
    setLocation(qs ? `/jobs?${qs}` : "/jobs", { replace: true });
  }, [search, province, district, category, setLocation]);

  // When province changes to 'all', reset district
  useEffect(() => {
    if (province === "all") {
      setDistrict("all");
    }
  }, [province]);

  const selectedProvinceObj = provincesData?.find(p => p.name === province);
  const districtsOptions = selectedProvinceObj?.districts || [];

  const clearFilters = () => {
    setSearch("");
    setProvince("all");
    setDistrict("all");
    setCategory("all");
  };

  const hasActiveFilters = search || province !== "all" || district !== "all" || category !== "all";

  return (
    <Layout>
      <div className="bg-primary/5 border-b border-border py-8">
        <div className="container mx-auto px-4 max-w-6xl">
          <h1 className="text-3xl font-bold mb-6">تصفح الوظائف</h1>
          
          <div className="bg-card p-4 rounded-xl shadow-sm border flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute right-3 top-3 text-muted-foreground w-5 h-5" />
              <Input 
                data-testid="input-job-search"
                placeholder="ابحث عن وظيفة..." 
                className="pl-4 pr-10 h-12"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            
            <div className="w-full md:w-48">
              <Select value={province} onValueChange={(val) => { setProvince(val); setDistrict("all"); }}>
                <SelectTrigger className="h-12 text-right dir-rtl">
                  <SelectValue placeholder="اختر المحافظة" />
                </SelectTrigger>
                <SelectContent dir="rtl">
                  <SelectItem value="all">كل المحافظات</SelectItem>
                  {provincesData?.map(p => (
                    <SelectItem key={p.id} value={p.name}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="w-full md:w-48">
              <Select 
                value={district} 
                onValueChange={setDistrict} 
                disabled={province === "all" || districtsOptions.length === 0}
              >
                <SelectTrigger className="h-12 text-right dir-rtl">
                  <SelectValue placeholder="اختر المنطقة" />
                </SelectTrigger>
                <SelectContent dir="rtl">
                  <SelectItem value="all">كل المناطق</SelectItem>
                  {districtsOptions.map(d => (
                    <SelectItem key={d.id} value={d.name}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="w-full md:w-48">
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="h-12 text-right dir-rtl">
                  <SelectValue placeholder="كل التصنيفات" />
                </SelectTrigger>
                <SelectContent dir="rtl">
                  <SelectItem value="all">كل التصنيفات</SelectItem>
                  {LISTING_CATEGORIES.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {hasActiveFilters && (
              <Button variant="ghost" className="h-12 px-4" onClick={clearFilters}>
                <X size={18} className="ml-2" />
                مسح
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 max-w-6xl py-12">
        <div className="mb-6 flex justify-between items-center">
          <h2 className="text-xl font-bold">
            {isLoading ? (
              <Skeleton className="h-6 w-32" />
            ) : (
              <span>النتائج ({data?.total || 0})</span>
            )}
          </h2>
        </div>

        {isError ? <div role="alert" className="rounded-2xl border border-destructive/20 bg-card p-10 text-center"><p className="font-bold">تعذّر تحميل الوظائف</p><Button variant="outline" className="mt-4" onClick={() => refetch()}>إعادة المحاولة</Button></div> : isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} className="h-64 w-full rounded-xl" />)}
          </div>
        ) : data?.jobs && data.jobs.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {data.jobs.map((job, idx) => (
              <JobCard key={job.id} job={job} index={idx} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-24 text-center bg-muted/20 rounded-2xl border border-dashed">
            <Frown className="w-16 h-16 text-muted-foreground/50 mb-4" />
            <h3 className="text-2xl font-bold mb-2">لا توجد نتائج</h3>
            <p className="text-muted-foreground max-w-md">
              لم نتمكن من العثور على وظائف مطابقة لبحثك. جرب تغيير كلمات البحث أو تخفيف الفلاتر.
            </p>
            {hasActiveFilters && (
              <Button variant="outline" className="mt-6" onClick={clearFilters}>
                مسح الفلاتر
              </Button>
            )}
          </div>
        )}
      </div>
    </Layout>
  );
}
