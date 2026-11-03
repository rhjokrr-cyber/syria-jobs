import { Link } from "wouter";
import { MapPin, Clock, Briefcase, ChevronLeft } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ar } from "date-fns/locale";
import type { Job } from "@workspace/api-client-react";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { motion } from "framer-motion";
import { ListingSafetyNotice } from "@/components/listing-safety-notice";
import { SaveJobButton } from "@/components/save-job-button";
import { expiryLabel } from "@/lib/listing-expiry";

export function JobCard({ job, index = 0 }: { job: Job, index?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.1 }}
    >
      <div className="relative">
        <Link href={`/jobs/${job.id}`} className="block">
        <Card className="flex flex-col transition-all duration-300 group hover:border-primary/50 hover:shadow-md">
          <CardHeader className="pb-3">
            <div className="flex justify-between items-start gap-4">
              <div className="min-w-0 pl-12">
                <h3 className="line-clamp-1 text-xl font-bold text-foreground transition-colors group-hover:text-primary">{job.title}</h3>
                <div className="flex items-center gap-2 text-muted-foreground mt-2 text-sm">
                  <MapPin size={16} className="shrink-0" />
                  <span className="truncate">{job.provinceName}، {job.districtName}</span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center shrink-0 border border-border">
                <Briefcase size={20} className="text-primary opacity-80" />
              </div>
            </div>
          </CardHeader>
          <CardContent className="pb-4 flex-1">
            <p className="text-muted-foreground line-clamp-2 text-sm leading-relaxed mb-4">
              {job.description}
            </p>
            <div className="mt-auto flex max-w-full flex-wrap gap-2 whitespace-normal [overflow-wrap:anywhere]">
              {job.category && (
                <Badge variant="outline" className="max-w-full whitespace-normal border-primary/20 text-primary [overflow-wrap:anywhere]">
                  {job.category}
                </Badge>
              )}
              {job.jobType && (
                <Badge variant="secondary" className="max-w-full whitespace-normal bg-secondary/50 font-normal [overflow-wrap:anywhere]">
                  {job.jobType}
                </Badge>
              )}
              {job.salary && (
                <Badge variant="outline" className="max-w-full whitespace-normal border-primary/20 bg-primary/5 font-normal text-primary [overflow-wrap:anywhere]">
                  {job.salary}
                </Badge>
              )}
            </div>
            <p className="mt-4 text-xs font-semibold text-muted-foreground" data-testid={`text-job-expiry-${job.id}`}>{expiryLabel(job.expiresAt)}</p>
          </CardContent>
          <CardFooter className="pt-0 flex items-center justify-between border-t border-border/50 bg-muted/20 px-6 py-3 mt-auto rounded-b-xl">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock size={14} />
              <span>
                {formatDistanceToNow(new Date(job.createdAt), { addSuffix: true, locale: ar })}
              </span>
            </div>
            <div className="text-primary flex items-center text-sm font-medium gap-1 opacity-0 group-hover:opacity-100 transition-opacity -translate-x-2 group-hover:translate-x-0 duration-300">
              التفاصيل <ChevronLeft size={16} />
            </div>
          </CardFooter>
        </Card>
        </Link>
        <SaveJobButton jobId={job.id} title={job.title} className="absolute left-4 top-4 z-10" />
      </div>
      <ListingSafetyNotice listingType="job" listingId={job.id} />
    </motion.div>
  );
}
