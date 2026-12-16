"use client";

import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ShieldCheck,
  FileText,
  CreditCard,
  AlertTriangle,
  Check,
  Loader2,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import { adminKeys } from "@/hooks/admin/adminQueryKeys";
import {
  getAdminTerms,
  publishTerms,
  type AdminTerms,
  type PublishTermsInput,
  type TermsType,
} from "@/axios/terms";
import {
  isWebsitePolicy,
  publishPlan,
  publishRequest,
  WEBSITE_POLICIES,
  withPublished,
  type PublishPlan,
  type WebsiteVersions,
} from "@/lib/legalVersions";

const TYPES: {
  type: TermsType;
  label: string;
  icon: typeof ShieldCheck;
  defaultUrl: string;
}[] = [
  {
    type: "privacy",
    label: "Privacy Policy",
    icon: ShieldCheck,
    defaultUrl: WEBSITE_POLICIES.privacy.url,
  },
  {
    type: "service",
    label: "Terms of Service",
    icon: FileText,
    defaultUrl: WEBSITE_POLICIES.service.url,
  },
  {
    type: "payments",
    label: "Payments Terms",
    icon: CreditCard,
    defaultUrl: "",
  },
];

function fmtDate(v?: string) {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString();
}

/**
 * What the admin can publish for the selected policy. The Privacy Policy and
 * the Terms of Service take their version from the website's Last Updated
 * date (lib/legalVersions), so the admin decides when, not what.
 */
export function PlanNotice({
  plan,
  label,
  loaded = true,
}: {
  plan: PublishPlan;
  label: string;
  /** False until the versions users accept now have loaded: nothing is said about them before that. */
  loaded?: boolean;
}) {
  if (plan.kind === "typed") return null;
  const warn = plan.kind === "publish" && plan.older;
  const tone = warn
    ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300"
    : plan.kind === "publish" && loaded
      ? "border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-900/50 dark:bg-brand-950/30 dark:text-brand-200"
      : "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300";
  let text: string;
  if (plan.kind === "undated") {
    text = `The website's ${label} has no Last Updated date at the top, so there is no version to publish. The date has to be added to the document on the website first.`;
  } else if (!loaded) {
    text = `The website's ${label} was last updated ${plan.version}. Loading the version users accept now…`;
  } else if (plan.kind === "current") {
    text = `Users already accept the ${label} the website shows (last updated ${plan.version}). When the document on the website changes, its new Last Updated date appears here to publish.`;
  } else if (plan.older) {
    text = `The website's ${label} was last updated ${plan.version}, which is older than the version users accept now (${plan.replaces}). Publish only if the website's text was changed back on purpose.`;
  } else if (plan.replaces) {
    text = `The website's ${label} was last updated ${plan.version}. Users still accept ${plan.replaces}. Publish when you want everyone to accept the ${plan.version} text.`;
  } else {
    text = `The website's ${label} was last updated ${plan.version}. No version is published yet.`;
  }
  return <p className={`mt-4 rounded-lg border p-3 text-sm ${tone}`}>{text}</p>;
}

export function TermsView({
  websiteVersions = {},
}: {
  /** Each website policy's Last Updated date, read when the site was built (app/admin/page.tsx). */
  websiteVersions?: WebsiteVersions;
}) {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: adminKeys.terms,
    queryFn: getAdminTerms,
  });

  const byType = useMemo(() => {
    const m = new Map<TermsType, AdminTerms>();
    (data ?? []).forEach((t) => m.set(t.termsType, t));
    return m;
  }, [data]);

  const [type, setType] = useState<TermsType>("privacy");
  const [version, setVersion] = useState("");
  const [contentUrl, setContentUrl] = useState(TYPES[0].defaultUrl);
  const [confirming, setConfirming] = useState(false);

  const loaded = data !== undefined;
  const plan = publishPlan(type, websiteVersions, byType.get(type)?.version);
  // A website policy publishes the date and page the website shows, and only
  // once the versions users accept now have loaded; Payments Terms, which has
  // no page here, takes typed values (lib/legalVersions).
  const fromWebsite = isWebsitePolicy(type);
  const request =
    fromWebsite && !loaded ? null : publishRequest(type, plan, { version, contentUrl });
  const nextUrl = fromWebsite ? WEBSITE_POLICIES[type].url : contentUrl.trim();

  const publish = useMutation({
    mutationFn: (input: PublishTermsInput) => publishTerms(input),
    onSuccess: (created) => {
      // Show the new version at once: until the reload lands, the old data
      // would offer to publish the same text again.
      qc.setQueryData<AdminTerms[]>(adminKeys.terms, (old) => withPublished(old, created));
      qc.invalidateQueries({ queryKey: adminKeys.terms });
      setConfirming(false);
      setVersion("");
    },
  });

  const selectType = (t: TermsType) => {
    setType(t);
    setContentUrl(TYPES.find((x) => x.type === t)?.defaultUrl ?? "");
    setConfirming(false);
    publish.reset();
  };

  const activeLabel = TYPES.find((x) => x.type === type)?.label ?? type;
  const canPublish = request !== null && !publish.isPending;

  return (
    <div className="mx-auto max-w-5xl">
      {/* Header */}
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Terms &amp; Versions
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Publish a new version of a policy to require every user to re-accept
            it. The Privacy Policy and Terms of Service are written on the
            website, and their Last Updated date is their version: here you
            decide when users must accept the text the website shows.
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <RefreshCw
            size={15}
            className={isFetching ? "animate-spin" : undefined}
          />
          Refresh
        </button>
      </div>

      {/* Current versions */}
      {isLoading ? (
        <div className="flex items-center gap-2 rounded-xl border border-slate-100 bg-white p-8 text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          <Loader2 size={16} className="animate-spin" /> Loading current
          versions…
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          Could not load terms. Check that you are signed in as an admin, then
          Refresh.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          {TYPES.map(({ type: t, label, icon: Icon }) => {
            const active = byType.get(t);
            return (
              <div
                key={t}
                className="rounded-xl border border-slate-100 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="mb-3 flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300">
                    <Icon size={17} />
                  </span>
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    {label}
                  </span>
                </div>
                {active ? (
                  <>
                    <p className="text-2xl font-black text-slate-900 dark:text-white">
                      {active.version}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Effective {fmtDate(active.effectiveFrom)}
                    </p>
                    <a
                      href={active.contentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
                    >
                      View document <ExternalLink size={12} />
                    </a>
                  </>
                ) : (
                  <p className="text-sm text-slate-400 dark:text-slate-500">
                    Not published yet
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Publish new version */}
      <div className="mt-8 rounded-xl border border-slate-100 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
          Publish a new version
        </h2>

        {/* Type selector */}
        <div className="mt-4 flex flex-wrap gap-2">
          {TYPES.map(({ type: t, label }) => (
            <button
              key={t}
              type="button"
              onClick={() => selectType(t)}
              className={`rounded-lg border px-3 py-1.5 text-sm transition-colors ${
                type === t
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <PlanNotice plan={plan} label={activeLabel} loaded={loaded} />

        {/* Inputs: typed only for a policy the website does not show */}
        {fromWebsite ? (
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="mb-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                New version (the website&apos;s Last Updated date)
              </dt>
              <dd className="font-semibold text-slate-900 dark:text-white">
                {!loaded
                  ? isError
                    ? "Unavailable until the current versions load"
                    : "Loading…"
                  : request
                    ? request.version
                    : "Nothing new to publish"}
                {request && (
                  <span className="mt-1 block text-xs font-normal text-slate-500 dark:text-slate-400">
                    Users see it as &quot;Version {request.version}&quot; when they are asked to accept.
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="mb-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Content URL
              </dt>
              <dd>
                <a
                  href={nextUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 break-all text-brand-700 hover:underline dark:text-brand-300"
                >
                  {nextUrl} <ExternalLink size={12} className="shrink-0" />
                </a>
              </dd>
            </div>
          </dl>
        ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-500 dark:text-slate-400">
              New version
            </span>
            <input
              value={version}
              onChange={(e) => {
                setVersion(e.target.value);
                setConfirming(false);
              }}
              placeholder="e.g. v1.1"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-400 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-500 dark:text-slate-400">
              Content URL
            </span>
            <input
              value={contentUrl}
              onChange={(e) => {
                setContentUrl(e.target.value);
                setConfirming(false);
              }}
              placeholder="https://companiescenter.com/…"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-400 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
        </div>
        )}

        {/* Warning */}
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
          <AlertTriangle size={15} className="mt-0.5 shrink-0" />
          <span>
            Publishing sets this as the active {activeLabel} and invalidates
            every user&apos;s acceptance: all users will be prompted to re-accept
            on next app open. This cannot be undone (you would publish another
            version to change it).
          </span>
        </div>

        {publish.isError && (
          <p className="mt-3 text-sm text-red-600 dark:text-red-400">
            Publish failed. Refresh, then try again.
          </p>
        )}
        {publish.isSuccess && (
          <p className="mt-3 flex items-center gap-1 text-sm text-emerald-600 dark:text-emerald-400">
            <Check size={15} /> Published. Users will re-accept on next open.
          </p>
        )}

        {/* Action */}
        <div className="mt-4 flex items-center justify-end gap-2">
          {confirming && request ? (
            <>
              <span className="mr-auto text-sm text-slate-600 dark:text-slate-300">
                Publish the {activeLabel}, version{" "}
                <strong>{request.version}</strong>, for all users?
              </span>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!canPublish}
                onClick={() => publish.mutate(request)}
                className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {publish.isPending && (
                  <Loader2 size={15} className="animate-spin" />
                )}
                Confirm publish
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={!canPublish}
              onClick={() => setConfirming(true)}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Publish new version
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
