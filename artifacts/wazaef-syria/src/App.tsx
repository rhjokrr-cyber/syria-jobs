import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ErrorBoundary } from "@/components/error-boundary";
import NotFound from "@/pages/not-found";

import Home from "@/pages/home";
import Jobs from "@/pages/jobs";
import JobDetail from "@/pages/job-detail";
import PostJob from "@/pages/post-job";
import JobSeekers from "@/pages/job-seekers";
import JobSeekerDetail from "@/pages/job-seeker-detail";
import PostJobSeeker from "@/pages/post-job-seeker";
import Admin from "@/pages/admin";
import SavedJobs from "@/pages/saved-jobs";
import MyListings from "@/pages/my-listings";

const queryClient = new QueryClient();

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/jobs" component={Jobs} />
      <Route path="/jobs/:id" component={JobDetail} />
      <Route path="/job/:id" component={JobDetail} />
      <Route path="/post-job" component={PostJob} />
      <Route path="/job-seekers" component={JobSeekers} />
      <Route path="/job-seekers/:id" component={JobSeekerDetail} />
      <Route path="/seeker/:id" component={JobSeekerDetail} />
      <Route path="/post-job-seeker" component={PostJobSeeker} />
      <Route path="/saved" component={SavedJobs} />
      <Route path="/my-listings" component={MyListings} />
      <Route path="/admin" component={Admin} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <ErrorBoundary>
              <Router />
            </ErrorBoundary>
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
