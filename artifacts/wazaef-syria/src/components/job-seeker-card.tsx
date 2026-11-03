import { Link } from "wouter";
import { MapPin, BriefcaseBusiness, Clock3, ArrowUpLeft } from "lucide-react";
import type { JobSeeker } from "@workspace/api-client-react";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { motion } from "framer-motion";
import { ListingSafetyNotice } from "@/components/listing-safety-notice";
import { expiryLabel } from "@/lib/listing-expiry";

export function JobSeekerCard({ seeker, index = 0 }: { seeker: JobSeeker; index?: number }) {
  return <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3, delay: index * .04 }}>
    <Link href={`/job-seekers/${seeker.id}`} data-testid={`card-job-seeker-${seeker.id}`} className="block">
      <Card className="group flex flex-col overflow-hidden transition hover:border-primary/40 hover:shadow-md">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="mb-2 flex flex-wrap gap-2">{seeker.category && <Badge variant="outline" className="border-primary/20 text-primary">{seeker.category}</Badge>}</div><h3 className="truncate text-xl font-bold transition-colors group-hover:text-primary" data-testid={`text-seeker-name-${seeker.id}`}>{seeker.name}</h3><p className="mt-1 text-sm font-semibold text-primary">{seeker.profession}</p></div><div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><BriefcaseBusiness size={20}/></div></div>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground"><MapPin size={15}/>{seeker.provinceName}، {seeker.districtName}</p>
        </CardHeader>
        <CardContent className="flex-1 pb-4">
          <p className="line-clamp-3 text-sm leading-7 text-muted-foreground">{seeker.bio}</p>
          <div className="mt-4 flex flex-wrap gap-2" data-testid={`tags-seeker-skills-${seeker.id}`}>
            {seeker.skills.slice(0, 5).map((skill, i) => <Badge key={`${skill}-${i}`} variant="secondary" className="max-w-full whitespace-normal [overflow-wrap:anywhere]">{skill}</Badge>)}
          </div>
        </CardContent>
        <CardFooter className="mt-auto flex-wrap justify-between gap-y-2 rounded-b-xl border-t border-border/60 bg-muted/20 px-5 py-3 text-xs text-muted-foreground"><span className="flex items-center gap-1.5"><Clock3 size={14}/>{seeker.experienceYears === 0 ? "خبرة مبتدئة" : `${seeker.experienceYears} سنوات خبرة`}</span><span className="font-semibold">{expiryLabel(seeker.expiresAt)}</span><span className="flex items-center gap-1 font-semibold text-primary">عرض الملف <ArrowUpLeft size={14}/></span></CardFooter>
      </Card>
    </Link>
    <ListingSafetyNotice listingType="job_seeker" listingId={seeker.id}/>
  </motion.div>;
}
