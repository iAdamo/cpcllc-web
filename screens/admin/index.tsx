"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AdminDashboardLayout from "@/components/layout/admin";
import useGlobalStore from "@/stores";
import { useAdminCacheBridge } from "@/hooks/useAdminCacheBridge";
import { useAdminDashboard } from "@/hooks/admin/useAdminQueries";
import DashboardView from "@/screens/admin/dashboard-view";
import { UsersView } from "@/screens/admin/views/UsersView";
import { ProvidersView } from "@/screens/admin/views/ProvidersView";
import { ClientsView } from "@/screens/admin/views/ClientsView";
import { JobsView } from "@/screens/admin/views/JobsView";
import { EngagementsView } from "@/screens/admin/views/EngagementsView";
import { ReviewModerationView } from "@/screens/admin/views/ReviewModerationView";
import { SupportView } from "@/screens/admin/views/SupportView";
import { DisputesView } from "@/screens/admin/views/DisputesView";
import { FraudView } from "@/screens/admin/views/FraudView";
import { FeatureFlagsView } from "@/screens/admin/views/FeatureFlagsView";
import { AuditView } from "@/screens/admin/views/AuditView";
import { RolesView } from "@/screens/admin/views/RolesView";
import { BroadcastCenterView } from "@/screens/admin/views/BroadcastCenterView";
import { ReferralsView } from "@/screens/admin/views/ReferralsView";
import { VerificationView } from "@/screens/admin/views/VerificationView";
import { SubscriptionsView } from "@/screens/admin/views/SubscriptionsView";
import { SystemHealthView } from "@/screens/admin/views/SystemHealthView";
import { ModerationView } from "@/screens/admin/views/ModerationView";
import { CatalogueView } from "@/screens/admin/views/CatalogueView";
import { AdsView } from "@/screens/admin/views/AdsView";
import { SettingsView } from "@/screens/admin/views/SettingsView";
import { TermsView } from "@/screens/admin/views/TermsView";
import { RetentionView } from "@/screens/admin/views/RetentionView";
import { LegalRequestsView } from "@/screens/admin/views/LegalRequestsView";
import { TeamsView } from "@/screens/admin/views/TeamsView";
import { PlaceholderView } from "@/screens/admin/views/PlaceholderView";
import {
  CalendarCheck,
  FolderKanban,
  MessageSquare,
  CreditCard,
  Wallet,
  Banknote,
  ShieldCheck,
  FileBarChart2,
  BellRing,
  Megaphone,
  LineChart,
  KeyRound,
  Settings,
  Cable,
  Plug,
  FileText,
} from "lucide-react";
import { AdminUserMe } from "@/types";
import type { WebsiteVersions } from "@/lib/legalVersions";

const AdminDashboard = ({
  websiteVersions,
}: {
  /** Each website policy's Last Updated date, for Admin > Terms. */
  websiteVersions?: WebsiteVersions;
}) => {
  const router = useRouter();
  const { activeView, user } = useGlobalStore();
  const [authState, setAuthState] = useState<"checking" | "ok" | "denied">(
    "checking",
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (
          !user ||
          (user &&
            (user.activeRole !== "Admin" ||
              (user.activeRoleId as AdminUserMe["adminUser"]).user !== user._id))
        ) {
          setAuthState("denied");
          return;
        }
        if ((user.activeRoleId as AdminUserMe["adminUser"])._id) {
          setAuthState("ok");
        } else {
          setAuthState("denied");
          // router.replace("/");
        }
      } catch {
        if (cancelled) return;
        setAuthState("denied");
        // router.replace("/");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router, user]);

  // Badges come from the same Zustand-backed dashboard slice that DashboardView
  // populates. First admin-area mount fires the bundled query once and parks
  // the result in the slice; every subsequent navigation reads from the slice.
  // Refresh / websocket invalidation are the only paths that refetch.
  const { data: dashboard } = useAdminDashboard({
    skip: authState !== "ok",
  });
  const b = dashboard?.badges;
  const badges: Record<string, number | undefined> = {
    openTickets: b?.openTickets ?? undefined,
    openDisputes: b?.openDisputes ?? undefined,
    fraudAlerts: b?.fraudAlerts ?? undefined,
    moderationQueue: b?.moderationQueue ?? undefined,
    openJobs: b?.openJobs ?? undefined,
  };

  // One-shot subscriber that re-fires the affected admin queries whenever
  // the backend emits admin:stats_invalidated. No polling, no per-view
  // refetch — the cache is the source of truth, sockets keep it fresh.
  useAdminCacheBridge(authState === "ok");

  if (authState === "checking") {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-400 text-sm">
        Verifying access…
      </div>
    );
  }

  if (authState === "denied") {
    router.replace("auth/signin");
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-400 text-sm">
        Redirecting to sign in…
      </div>
    );
  }

  return (
    <AdminDashboardLayout badges={badges}>
      {renderView(activeView as any, websiteVersions)}
    </AdminDashboardLayout>
  );
};

function renderView(view: string, websiteVersions?: WebsiteVersions) {
  switch (view) {
    case "dashboard":
      return <DashboardView />;
    case "users":
      return <UsersView />;
    case "support":
      return <SupportView />;
    case "disputes":
      return <DisputesView />;
    case "fraud":
      return <FraudView />;
    case "feature_flags":
      return <FeatureFlagsView />;
    case "audit":
      return <AuditView />;
    case "roles":
      return <RolesView />;
    case "broadcasts":
      return <BroadcastCenterView />;
    case "referrals":
      return <ReferralsView />;
    case "subscriptions":
      return <SubscriptionsView />;
    case "system_health":
      return <SystemHealthView />;
    case "moderation":
      return <ModerationView />;
    case "verification":
      return <VerificationView />;
    case "catalogue":
      return <CatalogueView />;
    case "ads":
      return <AdsView />;

    case "providers":
      return <ProvidersView />;
    case "clients":
      return <ClientsView />;
    case "jobs":
      return <JobsView />;
    case "engagements":
      return <EngagementsView />;
    case "reviews":
      return <ReviewModerationView />;
    case "bookings":
      return (
        <PlaceholderView
          title="Bookings"
          description="Review and resolve bookings between clients and providers."
          icon={CalendarCheck}
        />
      );
    case "projects":
      return (
        <PlaceholderView
          title="Projects"
          description="Long-running multi-milestone engagements between clients and providers."
          icon={FolderKanban}
        />
      );
    case "payments":
      return (
        <PlaceholderView
          title="Payments"
          description="Payments are processed off-platform; this view tracks reconciliation only."
          icon={CreditCard}
        />
      );
    case "wallets":
      return (
        <PlaceholderView
          title="Wallets"
          description="Wallet balances and transactions."
          icon={Wallet}
        />
      );
    case "withdrawals":
      return (
        <PlaceholderView
          title="Withdrawals"
          description="Approve, reject and audit provider withdrawal requests."
          icon={Banknote}
        />
      );
    case "escrow":
      return (
        <PlaceholderView
          title="Escrow"
          description="Monitor escrow balances and release of milestone funds."
          icon={ShieldCheck}
        />
      );
    case "reports":
      return (
        <PlaceholderView
          title="Reports"
          description="User-generated reports and abuse complaints."
          icon={FileBarChart2}
        />
      );
    case "notifications":
      return (
        <PlaceholderView
          title="Notifications"
          description="Send and audit platform notifications (email, SMS, push, in-app)."
          icon={BellRing}
        />
      );
    case "marketing":
      return (
        <PlaceholderView
          title="Marketing"
          description="Campaigns, banners, promotions and referral programs."
          icon={Megaphone}
        />
      );
    case "analytics":
      return (
        <PlaceholderView
          title="Analytics"
          description="Deep-dive metrics on growth, conversion, retention and LTV."
          icon={LineChart}
        />
      );
    case "compliance":
      return (
        <PlaceholderView
          title="Compliance"
          description="KYC reviews, sanctions screening and regulatory reporting."
          icon={KeyRound}
        />
      );
    case "cms":
      return (
        <PlaceholderView
          title="CMS"
          description="Homepage, categories, FAQs, help center, ToS and marketing banners."
          icon={FileText}
        />
      );
    case "settings":
      return <SettingsView />;
    case "terms":
      return <TermsView websiteVersions={websiteVersions} />;
    case "retention":
      return <RetentionView />;
    case "legal_requests":
      return <LegalRequestsView />;
    case "teams":
      return <TeamsView />;
    case "api":
      return (
        <PlaceholderView
          title="API Management"
          description="API keys, rate limits, webhooks."
          icon={Cable}
        />
      );
    case "integrations":
      return (
        <PlaceholderView
          title="Integrations"
          description="Third-party integrations and webhooks."
          icon={Plug}
        />
      );
    default:
      return <DashboardView />;
  }
}

export default AdminDashboard;
