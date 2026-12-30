import { lazy, Suspense } from "react";
import { Switch, Route, Redirect, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuthStore } from "@/lib/auth";
import { usePortalAuthStore } from "@/lib/portalAuth";
import { useFaviconSync } from "@/lib/siteConfig";
import SiteShell from "@/components/site/SiteShell";
import Home from "@/pages/site/Home";
import Work from "@/pages/site/Work";
import Services from "@/pages/site/Services";
import Project from "@/pages/site/Project";
import Start from "@/pages/site/Start";
import NotFound from "@/pages/site/NotFound";

// The CRM and client portal load on demand, so visitors to the public site never download them.
const Layout = lazy(() => import("@/components/Layout"));
const PortalLayout = lazy(() => import("@/components/PortalLayout"));
const Login = lazy(() => import("@/pages/Login"));
const PortalLogin = lazy(() => import("@/pages/portal/Login"));
const PortalDashboard = lazy(() => import("@/pages/portal/Dashboard"));
const PortalProjectDetail = lazy(() => import("@/pages/portal/ProjectDetail"));
const PortalTickets = lazy(() => import("@/pages/portal/Tickets"));
const PortalTicketDetail = lazy(() => import("@/pages/portal/TicketDetail"));
const AdminDashboard = lazy(() => import("@/pages/admin/Dashboard"));
const AdminUsers = lazy(() => import("@/pages/admin/Users"));
const AdminLeads = lazy(() => import("@/pages/admin/Leads"));
const AdminClients = lazy(() => import("@/pages/admin/Clients"));
const AdminCommissions = lazy(() => import("@/pages/admin/Commissions"));
const AdminReports = lazy(() => import("@/pages/admin/Reports"));
const ContentManager = lazy(() => import("@/pages/admin/ContentManager"));
const Consultations = lazy(() => import("@/pages/admin/Consultations"));
const AdminProjects = lazy(() => import("@/pages/admin/Projects"));
const AdminProjectDetail = lazy(() => import("@/pages/admin/ProjectDetail"));
const AdminTickets = lazy(() => import("@/pages/admin/Tickets"));
const AdminTicketDetail = lazy(() => import("@/pages/admin/TicketDetail"));
const SalesDashboard = lazy(() => import("@/pages/sales/Dashboard"));
const SalesLeads = lazy(() => import("@/pages/sales/Leads"));
const SalesClients = lazy(() => import("@/pages/sales/Clients"));
const SalesCommissions = lazy(() => import("@/pages/sales/Commissions"));
const SalesTasks = lazy(() => import("@/pages/sales/Tasks"));
const SalesProjects = lazy(() => import("@/pages/sales/Projects"));
const SalesProjectDetail = lazy(() => import("@/pages/sales/ProjectDetail"));
const SalesTickets = lazy(() => import("@/pages/sales/Tickets"));
const SalesTicketDetail = lazy(() => import("@/pages/sales/TicketDetail"));
const AdminTasks = lazy(() => import("@/pages/admin/Tasks"));

// Section links from the previous one-page site, still out there in ads and messages.
const OLD_SECTIONS: Record<string, string> = { "#projects": "/work", "#clients": "/work", "#services": "/services", "#contact": "/start" };
const PRIVATE = /^\/(login|portal|admin|sales)(\/|$)/;

function PublicSite() {
  const [path] = useLocation();
  const moved = path === "/" ? OLD_SECTIONS[window.location.hash] : undefined;
  if (moved) return <Redirect to={moved} replace />;
  return (
    <SiteShell>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/work" component={Work} />
        <Route path="/services" component={Services} />
        <Route path="/start" component={Start} />
        <Route path="/projects"><Redirect to="/work" replace /></Route>
        <Route path="/projects/:id" component={Project} />
        <Route component={NotFound} />
      </Switch>
    </SiteShell>
  );
}

function ProtectedRoute({ component: Component, adminOnly = false }: { component: React.ComponentType; adminOnly?: boolean }) {
  const { user } = useAuthStore();
  if (!user) return <Redirect to="/login" />;
  if (adminOnly && user.role !== "admin") return <Redirect to="/sales" />;
  return (
    <Layout>
      <Component />
    </Layout>
  );
}

function ProtectedPortalRoute({ component: Component }: { component: React.ComponentType }) {
  const { clientUser } = usePortalAuthStore();
  if (!clientUser) return <Redirect to="/portal/login" />;
  return (
    <PortalLayout>
      <Component />
    </PortalLayout>
  );
}

function Router() {
  const { user } = useAuthStore();
  const { clientUser } = usePortalAuthStore();
  const [path] = useLocation();
  useFaviconSync();

  if (!PRIVATE.test(path)) return <PublicSite />;

  return (
    <Suspense fallback={<div className="min-h-screen" />}>
    <Switch>
      <Route path="/login">
        {user ? <Redirect to={user.role === "admin" ? "/admin" : "/sales"} /> : <Login />}
      </Route>

      {/* Client Portal Routes */}
      <Route path="/portal/login">
        {clientUser ? <Redirect to="/portal" /> : <PortalLogin />}
      </Route>
      <Route path="/portal">
        <ProtectedPortalRoute component={PortalDashboard} />
      </Route>
      <Route path="/portal/projects/:id">
        <ProtectedPortalRoute component={PortalProjectDetail} />
      </Route>
      <Route path="/portal/tickets">
        <ProtectedPortalRoute component={PortalTickets} />
      </Route>
      <Route path="/portal/tickets/:id">
        <ProtectedPortalRoute component={PortalTicketDetail} />
      </Route>

      {/* Admin Routes */}
      <Route path="/admin">
        <ProtectedRoute component={AdminDashboard} adminOnly />
      </Route>
      <Route path="/admin/users">
        <ProtectedRoute component={AdminUsers} adminOnly />
      </Route>
      <Route path="/admin/leads">
        <ProtectedRoute component={AdminLeads} adminOnly />
      </Route>
      <Route path="/admin/clients">
        <ProtectedRoute component={AdminClients} adminOnly />
      </Route>
      <Route path="/admin/commissions">
        <ProtectedRoute component={AdminCommissions} adminOnly />
      </Route>
      <Route path="/admin/reports">
        <ProtectedRoute component={AdminReports} adminOnly />
      </Route>
      <Route path="/admin/content">
        <ProtectedRoute component={ContentManager} adminOnly />
      </Route>
      <Route path="/admin/consultations">
        <ProtectedRoute component={Consultations} adminOnly />
      </Route>
      <Route path="/admin/tasks">
        <ProtectedRoute component={AdminTasks} adminOnly />
      </Route>
      <Route path="/admin/projects">
        <ProtectedRoute component={AdminProjects} adminOnly />
      </Route>
      <Route path="/admin/projects/:id">
        <ProtectedRoute component={AdminProjectDetail} adminOnly />
      </Route>
      <Route path="/admin/tickets">
        <ProtectedRoute component={AdminTickets} adminOnly />
      </Route>
      <Route path="/admin/tickets/:id">
        <ProtectedRoute component={AdminTicketDetail} adminOnly />
      </Route>

      {/* Sales Routes */}
      <Route path="/sales">
        <ProtectedRoute component={SalesDashboard} />
      </Route>
      <Route path="/sales/leads">
        <ProtectedRoute component={SalesLeads} />
      </Route>
      <Route path="/sales/clients">
        <ProtectedRoute component={SalesClients} />
      </Route>
      <Route path="/sales/commissions">
        <ProtectedRoute component={SalesCommissions} />
      </Route>
      <Route path="/sales/tasks">
        <ProtectedRoute component={SalesTasks} />
      </Route>
      <Route path="/sales/projects">
        <ProtectedRoute component={SalesProjects} />
      </Route>
      <Route path="/sales/projects/:id">
        <ProtectedRoute component={SalesProjectDetail} />
      </Route>
      <Route path="/sales/tickets">
        <ProtectedRoute component={SalesTickets} />
      </Route>
      <Route path="/sales/tickets/:id">
        <ProtectedRoute component={SalesTicketDetail} />
      </Route>

      <Route component={NotFound} />
    </Switch>
    </Suspense>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
