import {
  ActivityPage,
  ReviewQuality,
  ReviewSettings,
  ReviewThresholds,
  ActivitySummary,
  ActivityType,
  AdminNotifications,
  AdminUser,
  EmailCampaignKey,
  EmailCampaignRecipients,
  EmailCampaignsStatus,
  BitbucketPull,
  BitbucketRepo,
  GithubAppStatus,
  ReviewOutcomes,
  ReviewRule,
  ReviewRuleKind,
  RevenueOverview,
  RevenueSubscription,
  RevenuePayment,
  PaymentKind,
  PublicScan,
  AdminUsageSummary,
  AdminUserUsageDetail,
  AnalyticsOverview,
  AnalyticsTrend,
  FindingsReport,
  OrgActivityEntry,
  PrReviewReport,
  ComplianceFramework,
  ComplianceReport,
  DoraMetrics,
  Audit,
  BenchmarkDifficulty,
  BenchmarkModel,
  ChangePlanResult,
  Finding,
  FindingStatus,
  StatusFeedback,
  GithubPullRequest,
  GithubRepo,
  GithubStatus,
  GitlabMergeRequest,
  GitlabProject,
  GitlabStatus,
  Investigation,
  InvitePreview,
  OrgRole,
  WebVitalMetricSummary,
  OrganizationDetail,
  OrganizationInvite,
  Plan,
  PlanRequest,
  ScanFile,
  ScanJob,
  Usage,
  User,
  Verdict,
  WebhookConfig,
  WebhookProvider,
} from "./types";
import { readAttribution } from "./attribution";

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  "https://audit-bench-backend-git-1043712126325.us-central1.run.app";
const TOKEN_KEY = "auditbench_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  window.localStorage.removeItem(TOKEN_KEY);
}

let onUnauthorized: (() => void) | null = null;
export function registerUnauthorizedHandler(fn: () => void): void {
  onUnauthorized = fn;
}

export class ApiError extends Error {
  status: number;
  scope?: string;
  resetsAt?: string;

  constructor(
    message: string,
    status: number,
    extra?: { scope?: string; resetsAt?: string },
  ) {
    super(message);
    this.status = status;
    this.scope = extra?.scope;
    this.resetsAt = extra?.resetsAt;
  }
}

function authHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function unwrap<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    if (res.status === 401) onUnauthorized?.();
    throw new ApiError(
      body.message || `Request failed with status ${res.status}`,
      res.status,
      body,
    );
  }
  // A controller handler that resolves to `null`/`undefined` (e.g. "no
  // organization yet") sends a 200 with an empty body, not the literal
  // text "null" — res.json() would throw on that, so read as text first.
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

// ---------- Auth ----------

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export function signup(
  email: string,
  password: string,
  name?: string,
): Promise<AuthResponse> {
  return fetch(`${API_URL}/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      password,
      name,
      attribution: readAttribution(),
    }),
  }).then((res) => unwrap<AuthResponse>(res));
}

export function login(email: string, password: string): Promise<AuthResponse> {
  return fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  }).then((res) => unwrap<AuthResponse>(res));
}

// ---------- Forgot password (email code → verify → new password) ----------

/** Step 1: emails a 6-digit code. Answers the same whether or not the account exists. */
export function requestPasswordReset(email: string): Promise<{ ok: true }> {
  return fetch(`${API_URL}/auth/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  }).then((res) => unwrap<{ ok: true }>(res));
}

/** Step 2: the code from the email, traded for a short-lived reset token. */
export function verifyPasswordResetCode(
  email: string,
  code: string,
): Promise<{ resetToken: string }> {
  return fetch(`${API_URL}/auth/forgot-password/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, code }),
  }).then((res) => unwrap<{ resetToken: string }>(res));
}

/** Step 3: sets the new password and returns a fresh session (other sessions are signed out). */
export function resetPassword(
  email: string,
  resetToken: string,
  password: string,
): Promise<AuthResponse> {
  return fetch(`${API_URL}/auth/reset-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, resetToken, password }),
  }).then((res) => unwrap<AuthResponse>(res));
}

// ---------- OAuth login ("Continue with GitHub/GitLab/Google") ----------

// Full-page redirects, not fetch calls — the browser navigates through the
// provider's own site, so these are just URLs for an <a href>, not API calls.
export function githubOAuthUrl(): string {
  return `${API_URL}/auth/github`;
}

export function gitlabOAuthUrl(): string {
  return `${API_URL}/auth/gitlab`;
}

export function googleOAuthUrl(): string {
  return `${API_URL}/auth/google`;
}

// The redirect back lands on /oauth/callback?code=... — this exchanges that
// one-time code for a real session (see backend OAuthController).
export function exchangeOAuthCode(code: string): Promise<AuthResponse> {
  return fetch(`${API_URL}/auth/oauth/exchange`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // Only used by the backend when this sign-in created the account.
    body: JSON.stringify({ code, attribution: readAttribution() }),
  }).then((res) => unwrap<AuthResponse>(res));
}

export function getMe(): Promise<User> {
  return fetch(`${API_URL}/me`, { headers: authHeaders() }).then((res) =>
    unwrap<User>(res),
  );
}

export function getUsage(): Promise<Usage> {
  return fetch(`${API_URL}/me/usage`, { headers: authHeaders() }).then((res) =>
    unwrap<Usage>(res),
  );
}

export function changePlan(slug: string): Promise<ChangePlanResult> {
  return fetch(`${API_URL}/me/plan`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ slug }),
  }).then((res) => unwrap<ChangePlanResult>(res));
}

export function getMyPlanRequests(): Promise<PlanRequest[]> {
  return fetch(`${API_URL}/me/plan-requests`, { headers: authHeaders() }).then(
    (res) => unwrap<PlanRequest[]>(res),
  );
}

export function listPlans(): Promise<Plan[]> {
  return fetch(`${API_URL}/plans`).then((res) => unwrap<Plan[]>(res));
}

// ---------- Organization ----------

export function getMyOrganization(): Promise<OrganizationDetail | null> {
  return fetch(`${API_URL}/organization`, { headers: authHeaders() }).then(
    (res) => unwrap<OrganizationDetail | null>(res),
  );
}

export function createOrganization(name: string): Promise<OrganizationDetail> {
  return fetch(`${API_URL}/organization`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name }),
  }).then((res) => unwrap<OrganizationDetail>(res));
}

export function inviteToOrganization(
  email: string,
  role: OrgRole,
): Promise<OrganizationInvite> {
  return fetch(`${API_URL}/organization/invites`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ email, role }),
  }).then((res) => unwrap<OrganizationInvite>(res));
}

export function revokeOrganizationInvite(inviteId: string): Promise<void> {
  return fetch(`${API_URL}/organization/invites/${inviteId}`, {
    method: "DELETE",
    headers: authHeaders(),
  }).then((res) => unwrap<void>(res));
}

export function getInvitePreview(token: string): Promise<InvitePreview> {
  return fetch(`${API_URL}/organization/invites/${token}/preview`).then((res) =>
    unwrap<InvitePreview>(res),
  );
}

export function acceptOrganizationInvite(
  token: string,
): Promise<OrganizationDetail> {
  return fetch(`${API_URL}/organization/invites/${token}/accept`, {
    method: "POST",
    headers: authHeaders(),
  }).then((res) => unwrap<OrganizationDetail>(res));
}

export function updateOrganizationMemberRole(
  memberId: string,
  role: OrgRole,
): Promise<void> {
  return fetch(`${API_URL}/organization/members/${memberId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ role }),
  }).then((res) => unwrap<void>(res));
}

export function removeOrganizationMember(memberId: string): Promise<void> {
  return fetch(`${API_URL}/organization/members/${memberId}`, {
    method: "DELETE",
    headers: authHeaders(),
  }).then((res) => unwrap<void>(res));
}

export function leaveOrganization(): Promise<{
  left: boolean;
  organizationDeleted: boolean;
}> {
  return fetch(`${API_URL}/organization/leave`, {
    method: "POST",
    headers: authHeaders(),
  }).then((res) =>
    unwrap<{ left: boolean; organizationDeleted: boolean }>(res),
  );
}

export function deleteOrganization(): Promise<void> {
  return fetch(`${API_URL}/organization`, {
    method: "DELETE",
    headers: authHeaders(),
  }).then((res) => unwrap<void>(res));
}

// ---------- Admin ----------

export function listAdminUsers(): Promise<AdminUser[]> {
  return fetch(`${API_URL}/admin/users`, { headers: authHeaders() }).then(
    (res) => unwrap<AdminUser[]>(res),
  );
}

export function getAdminUsageSummary(): Promise<AdminUsageSummary> {
  return fetch(`${API_URL}/admin/usage/summary`, {
    headers: authHeaders(),
  }).then((res) => unwrap<AdminUsageSummary>(res));
}

export function getAdminUserUsage(
  userId: string,
): Promise<AdminUserUsageDetail> {
  return fetch(`${API_URL}/admin/users/${userId}/usage`, {
    headers: authHeaders(),
  }).then((res) => unwrap<AdminUserUsageDetail>(res));
}

export function renewUserPlan(
  userId: string,
): Promise<{ id: string; planExpiresAt: string | null; plan: Plan }> {
  return fetch(`${API_URL}/admin/users/${userId}/renew-plan`, {
    method: "POST",
    headers: authHeaders(),
  }).then((res) =>
    unwrap<{ id: string; planExpiresAt: string | null; plan: Plan }>(res),
  );
}

export function listAdminPlanRequests(status?: string): Promise<PlanRequest[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  return fetch(`${API_URL}/admin/plan-requests${query}`, {
    headers: authHeaders(),
  }).then((res) => unwrap<PlanRequest[]>(res));
}

export function approvePlanRequest(id: string): Promise<PlanRequest> {
  return fetch(`${API_URL}/admin/plan-requests/${id}/approve`, {
    method: "POST",
    headers: authHeaders(),
  }).then((res) => unwrap<PlanRequest>(res));
}

export function rejectPlanRequest(
  id: string,
  note?: string,
): Promise<PlanRequest> {
  return fetch(`${API_URL}/admin/plan-requests/${id}/reject`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ note }),
  }).then((res) => unwrap<PlanRequest>(res));
}

export function updateUserRole(
  userId: string,
  role: string,
): Promise<AdminUser> {
  return fetch(`${API_URL}/admin/users/${userId}/role`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ role }),
  }).then((res) => unwrap<AdminUser>(res));
}

export function updateUserStatus(
  userId: string,
  isActive: boolean,
): Promise<AdminUser> {
  return fetch(`${API_URL}/admin/users/${userId}/status`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ isActive }),
  }).then((res) => unwrap<AdminUser>(res));
}

/** Permanently deletes a user (super admin only). `confirmEmail` must match the user's email. */
export function deleteAdminUser(
  userId: string,
  confirmEmail: string,
): Promise<{ deleted: true }> {
  return fetch(`${API_URL}/admin/users/${encodeURIComponent(userId)}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ confirmEmail }),
  }).then((res) => unwrap<{ deleted: true }>(res));
}

export function updateUserProfile(
  userId: string,
  data: { name?: string; planId?: string },
): Promise<AdminUser> {
  return fetch(`${API_URL}/admin/users/${userId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(data),
  }).then((res) => unwrap<AdminUser>(res));
}

// ---------- Admin activity & notifications ----------

export function listAdminActivity(params: {
  type?: ActivityType;
  q?: string;
  userId?: string;
  cursor?: string;
}): Promise<ActivityPage> {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) query.set(k, v);
  return fetch(`${API_URL}/admin/activity?${query}`, {
    headers: authHeaders(),
  }).then((res) => unwrap<ActivityPage>(res));
}

export function getAdminActivitySummary(): Promise<ActivitySummary> {
  return fetch(`${API_URL}/admin/activity/summary`, {
    headers: authHeaders(),
  }).then((res) => unwrap<ActivitySummary>(res));
}

export function getAdminNotifications(): Promise<AdminNotifications> {
  return fetch(`${API_URL}/admin/notifications`, {
    headers: authHeaders(),
  }).then((res) => unwrap<AdminNotifications>(res));
}

export function markAdminNotificationsSeen(): Promise<{ ok: true }> {
  return fetch(`${API_URL}/admin/notifications/seen`, {
    method: "POST",
    headers: authHeaders(),
  }).then((res) => unwrap<{ ok: true }>(res));
}

// ---------- Audits ----------

export interface RunAuditInput {
  filename?: string;
  code: string;
  provider?: string;
  focusAreas?: string[];
}

export function runAudit(input: RunAuditInput): Promise<Audit> {
  return fetch(`${API_URL}/audit`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(input),
  }).then((res) => unwrap<Audit>(res));
}

export function getAudit(id: string): Promise<Audit> {
  return fetch(`${API_URL}/audit/${id}`, { headers: authHeaders() }).then(
    (res) => unwrap<Audit>(res),
  );
}

export function setAuditFindingStatus(
  auditId: string,
  findingIndex: number,
  status: FindingStatus,
): Promise<Audit> {
  return fetch(`${API_URL}/audit/${auditId}/findings/${findingIndex}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ status }),
  }).then((res) => unwrap<Audit>(res));
}

/** Deletes a scan and its report. */
export function deleteRepositoryScan(id: string): Promise<{ deleted: true }> {
  return fetch(`${API_URL}/repository/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  }).then((res) => unwrap<{ deleted: true }>(res));
}

/** Deletes the signed-in account and all its data; confirmEmail must match the account. */
export function deleteMyAccount(
  confirmEmail: string,
): Promise<{ deleted: true }> {
  return fetch(`${API_URL}/me`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ confirmEmail }),
  }).then((res) => unwrap<{ deleted: true }>(res));
}

/** Posts a finished PR/MR review to GitHub/GitLab again. */
export function republishScan(
  id: string,
): Promise<{ prPublishedAt: string | null; prPublishError: string | null }> {
  return fetch(`${API_URL}/repository/${id}/publish`, {
    method: "POST",
    headers: authHeaders(),
  }).then((res) =>
    unwrap<{ prPublishedAt: string | null; prPublishError: string | null }>(
      res,
    ),
  );
}

/** Sets a finding's triage status; with "won't fix", optionally why (recorded as review feedback). */
export function setScanFileFindingStatus(
  scanFileId: string,
  findingIndex: number,
  status: FindingStatus,
  feedback: StatusFeedback = {},
): Promise<ScanFile> {
  return fetch(
    `${API_URL}/repository/scan-files/${scanFileId}/findings/${findingIndex}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({
        status,
        reason: feedback.reason,
        comment: feedback.comment?.trim() || undefined,
      }),
    },
  ).then((res) => unwrap<ScanFile>(res));
}

export function listAudits(): Promise<Audit[]> {
  return fetch(`${API_URL}/audit`, { headers: authHeaders() }).then((res) =>
    unwrap<Audit[]>(res),
  );
}

// ---------- Repository scans ----------

export function startRepositoryScan(
  file: File,
  provider?: string,
): Promise<ScanJob> {
  const form = new FormData();
  form.append("file", file);
  if (provider) form.append("provider", provider);
  return fetch(`${API_URL}/repository`, {
    method: "POST",
    headers: authHeaders(),
    body: form,
  }).then((res) => unwrap<ScanJob>(res));
}

export function getRepositoryScan(id: string): Promise<ScanJob> {
  return fetch(`${API_URL}/repository/${id}`, { headers: authHeaders() }).then(
    (res) => unwrap<ScanJob>(res),
  );
}

export function listRepositoryScans(): Promise<ScanJob[]> {
  return fetch(`${API_URL}/repository`, { headers: authHeaders() }).then(
    (res) => unwrap<ScanJob[]>(res),
  );
}

// ---------- Fix in editor ----------

export function getFixFileContent(
  scanJobId: string,
  path: string,
): Promise<{ content: string }> {
  return fetch(
    `${API_URL}/repository/${scanJobId}/fix/content?path=${encodeURIComponent(path)}`,
    {
      headers: authHeaders(),
    },
  ).then((res) => unwrap<{ content: string }>(res));
}

export interface CommitFixResult {
  commitUrl: string;
  pullRequestUrl?: string;
  created: boolean;
}

export function commitFix(
  scanJobId: string,
  path: string,
  content: string,
  message?: string,
): Promise<CommitFixResult> {
  return fetch(`${API_URL}/repository/${scanJobId}/fix/commit`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ path, content, message }),
  }).then((res) => unwrap<CommitFixResult>(res));
}

export interface RecheckFixResult {
  before: { verdict: Verdict | null; findingsCount: number };
  after: { verdict: Verdict; findings: Finding[] };
  resolved: boolean;
}

export function recheckFix(
  scanJobId: string,
  path: string,
  content: string,
): Promise<RecheckFixResult> {
  return fetch(`${API_URL}/repository/${scanJobId}/fix/recheck`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ path, content }),
  }).then((res) => unwrap<RecheckFixResult>(res));
}

/** Automatic checks the backend runs on an AI fix before it is shown (fix/fix-validation.ts). */
export interface FixValidation {
  status: "passed" | "failed" | "not_checked";
  checks: Array<{
    name: "changed" | "complete" | "syntax" | "exports" | "size";
    status: "passed" | "failed" | "warning" | "skipped";
    detail: string;
  }>;
  summary: string;
}

export interface AiFixResult {
  /** The model's root-cause analysis, elicited before fixedCode to improve fix quality — not shown by default, available if useful. */
  reasoning: string;
  fixedCode: string;
  explanation: string;
  /** Absent from a backend deployed before fix checks existed. */
  validation?: FixValidation;
}

export function aiFix(
  scanJobId: string,
  path: string,
  content: string,
  finding: Finding,
): Promise<AiFixResult> {
  return fetch(`${API_URL}/repository/${scanJobId}/fix/ai`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ path, content, finding }),
  }).then((res) => unwrap<AiFixResult>(res));
}

export function aiFixAll(
  scanJobId: string,
  path: string,
  content: string,
  findings: Finding[],
): Promise<AiFixResult> {
  return fetch(`${API_URL}/repository/${scanJobId}/fix/ai/all`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ path, content, findings }),
  }).then((res) => unwrap<AiFixResult>(res));
}

// ---------- GitHub ----------

export function getGithubStatus(): Promise<GithubStatus> {
  return fetch(`${API_URL}/github/status`, { headers: authHeaders() }).then(
    (res) => unwrap<GithubStatus>(res),
  );
}

/** "Connect GitHub/GitLab" by OAuth: the provider's consent page to send the browser to. */
export function startHostConnect(
  provider: "github" | "gitlab",
): Promise<{ url: string }> {
  return fetch(`${API_URL}/auth/${provider}/connect`, {
    method: "POST",
    headers: authHeaders(),
  }).then((res) => unwrap<{ url: string }>(res));
}

/** Finishes the OAuth connection when the provider sends the browser back. */
export function completeHostConnect(
  provider: "github" | "gitlab",
  code: string,
  state: string,
): Promise<{ connected: true; username: string }> {
  return fetch(`${API_URL}/auth/connect/complete`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ provider, code, state }),
  }).then((res) => unwrap<{ connected: true; username: string }>(res));
}

export function connectGithub(token: string): Promise<{ username: string }> {
  return fetch(`${API_URL}/github/connect`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ token }),
  }).then((res) => unwrap<{ username: string }>(res));
}

export function disconnectGithub(): Promise<void> {
  return fetch(`${API_URL}/github/disconnect`, {
    method: "DELETE",
    headers: authHeaders(),
  }).then((res) => unwrap<void>(res));
}

export function listGithubRepos(): Promise<GithubRepo[]> {
  return fetch(`${API_URL}/github/repos`, { headers: authHeaders() }).then(
    (res) => unwrap<GithubRepo[]>(res),
  );
}

export function listGithubBranches(
  owner: string,
  repo: string,
): Promise<string[]> {
  return fetch(`${API_URL}/github/repos/${owner}/${repo}/branches`, {
    headers: authHeaders(),
  }).then((res) => unwrap<string[]>(res));
}

export function listGithubPulls(
  owner: string,
  repo: string,
): Promise<GithubPullRequest[]> {
  return fetch(`${API_URL}/github/repos/${owner}/${repo}/pulls`, {
    headers: authHeaders(),
  }).then((res) => unwrap<GithubPullRequest[]>(res));
}

export function scanGithubRepo(
  owner: string,
  repo: string,
  ref?: string,
  provider?: string,
): Promise<ScanJob> {
  return fetch(`${API_URL}/github/scan`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ owner, repo, ref, provider }),
  }).then((res) => unwrap<ScanJob>(res));
}

export function reviewGithubPr(
  owner: string,
  repo: string,
  pullNumber: number,
  provider?: string,
): Promise<ScanJob> {
  return fetch(`${API_URL}/github/pr`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ owner, repo, pullNumber, provider }),
  }).then((res) => unwrap<ScanJob>(res));
}

/** Any pull request by its link; with postToGithub the review is posted on the PR as the connected account. */
export function reviewGithubPrByUrl(
  prUrl: string,
  postToGithub: boolean,
  provider?: string,
): Promise<ScanJob> {
  return fetch(`${API_URL}/github/pr-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ prUrl, postToGithub, provider }),
  }).then((res) => unwrap<ScanJob>(res));
}

// ---------- GitHub App ----------

export function getGithubAppStatus(): Promise<GithubAppStatus> {
  return fetch(`${API_URL}/github-app/status`, { headers: authHeaders() }).then(
    (res) => unwrap<GithubAppStatus>(res),
  );
}

export function getGithubAppInstallUrl(): Promise<{ url: string }> {
  return fetch(`${API_URL}/github-app/install-url`, {
    headers: authHeaders(),
  }).then((res) => unwrap<{ url: string }>(res));
}

export function claimGithubInstallation(id: number): Promise<GithubAppStatus> {
  return fetch(`${API_URL}/github-app/installations/${id}/claim`, {
    method: "POST",
    headers: authHeaders(),
  }).then((res) => unwrap<GithubAppStatus>(res));
}

export function updateGithubInstallation(
  id: number,
  autoReview: boolean,
): Promise<GithubAppStatus> {
  return fetch(`${API_URL}/github-app/installations/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ autoReview }),
  }).then((res) => unwrap<GithubAppStatus>(res));
}

export function unlinkGithubInstallation(id: number): Promise<GithubAppStatus> {
  return fetch(`${API_URL}/github-app/installations/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  }).then((res) => unwrap<GithubAppStatus>(res));
}

/** Super admin: GitHub's create-app-from-manifest form target and manifest. */
export function getGithubAppManifest(
  org?: string,
): Promise<{ action: string; manifest: string }> {
  const q = org?.trim() ? `?org=${encodeURIComponent(org.trim())}` : "";
  return fetch(`${API_URL}/github-app/manifest${q}`, {
    headers: authHeaders(),
  }).then((res) => unwrap<{ action: string; manifest: string }>(res));
}

// ---------- Review rules ----------

export function listReviewRules(): Promise<ReviewRule[]> {
  return fetch(`${API_URL}/review-rules`, { headers: authHeaders() }).then(
    (res) => unwrap<ReviewRule[]>(res),
  );
}

export function getReviewOutcomes(): Promise<ReviewOutcomes> {
  return fetch(`${API_URL}/review-rules/outcomes`, {
    headers: authHeaders(),
  }).then((res) => unwrap<ReviewOutcomes>(res));
}

export function getReviewQuality(): Promise<ReviewQuality> {
  return fetch(`${API_URL}/review-rules/quality`, {
    headers: authHeaders(),
  }).then((res) => unwrap<ReviewQuality>(res));
}

export function getReviewSettings(): Promise<ReviewSettings> {
  return fetch(`${API_URL}/review-rules/settings`, {
    headers: authHeaders(),
  }).then((res) => unwrap<ReviewSettings>(res));
}

export function updateReviewSettings(
  input: Partial<ReviewThresholds>,
): Promise<ReviewThresholds> {
  return fetch(`${API_URL}/review-rules/settings`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(input),
  }).then((res) => unwrap<ReviewThresholds>(res));
}

/** Admins: review usefulness across every team. */
export function getAdminReviewQuality(days = 90): Promise<ReviewQuality> {
  return fetch(`${API_URL}/admin/review-quality?days=${days}`, {
    headers: authHeaders(),
  }).then((res) => unwrap<ReviewQuality>(res));
}

export function createReviewRule(input: {
  kind: ReviewRuleKind;
  text: string;
  repo?: string;
  shared?: boolean;
}): Promise<ReviewRule> {
  return fetch(`${API_URL}/review-rules`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(input),
  }).then((res) => unwrap<ReviewRule>(res));
}

export function updateReviewRule(
  id: string,
  input: { enabled?: boolean; text?: string },
): Promise<ReviewRule> {
  return fetch(`${API_URL}/review-rules/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(input),
  }).then((res) => unwrap<ReviewRule>(res));
}

export function deleteReviewRule(id: string): Promise<{ deleted: true }> {
  return fetch(`${API_URL}/review-rules/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  }).then((res) => unwrap<{ deleted: true }>(res));
}

// ---------- Bitbucket ----------

export function getBitbucketStatus(): Promise<{
  connected: boolean;
  username: string | null;
}> {
  return fetch(`${API_URL}/bitbucket/status`, { headers: authHeaders() }).then(
    (res) => unwrap<{ connected: boolean; username: string | null }>(res),
  );
}

export function connectBitbucket(
  token: string,
): Promise<{ username: string | null }> {
  return fetch(`${API_URL}/bitbucket/connect`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ token }),
  }).then((res) => unwrap<{ username: string | null }>(res));
}

export function disconnectBitbucket(): Promise<void> {
  return fetch(`${API_URL}/bitbucket/disconnect`, {
    method: "DELETE",
    headers: authHeaders(),
  }).then((res) => unwrap<void>(res));
}

export function listBitbucketRepos(): Promise<BitbucketRepo[]> {
  return fetch(`${API_URL}/bitbucket/repos`, { headers: authHeaders() }).then(
    (res) => unwrap<BitbucketRepo[]>(res),
  );
}

export function listBitbucketBranches(
  workspace: string,
  slug: string,
): Promise<string[]> {
  return fetch(
    `${API_URL}/bitbucket/repos/${encodeURIComponent(workspace)}/${encodeURIComponent(slug)}/branches`,
    {
      headers: authHeaders(),
    },
  ).then((res) => unwrap<string[]>(res));
}

export function listBitbucketPulls(
  workspace: string,
  slug: string,
): Promise<BitbucketPull[]> {
  return fetch(
    `${API_URL}/bitbucket/repos/${encodeURIComponent(workspace)}/${encodeURIComponent(slug)}/pulls`,
    {
      headers: authHeaders(),
    },
  ).then((res) => unwrap<BitbucketPull[]>(res));
}

export function scanBitbucketRepo(
  workspace: string,
  repoSlug: string,
  ref?: string,
): Promise<ScanJob> {
  return fetch(`${API_URL}/bitbucket/scan`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ workspace, repoSlug, ref }),
  }).then((res) => unwrap<ScanJob>(res));
}

export function reviewBitbucketPr(
  workspace: string,
  repoSlug: string,
  pullId: number,
): Promise<ScanJob> {
  return fetch(`${API_URL}/bitbucket/pr`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ workspace, repoSlug, pullId }),
  }).then((res) => unwrap<ScanJob>(res));
}

// ---------- GitLab ----------

export function getGitlabStatus(): Promise<GitlabStatus> {
  return fetch(`${API_URL}/gitlab/status`, { headers: authHeaders() }).then(
    (res) => unwrap<GitlabStatus>(res),
  );
}

export function connectGitlab(token: string): Promise<{ username: string }> {
  return fetch(`${API_URL}/gitlab/connect`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ token }),
  }).then((res) => unwrap<{ username: string }>(res));
}

export function disconnectGitlab(): Promise<void> {
  return fetch(`${API_URL}/gitlab/disconnect`, {
    method: "DELETE",
    headers: authHeaders(),
  }).then((res) => unwrap<void>(res));
}

export function listGitlabProjects(): Promise<GitlabProject[]> {
  return fetch(`${API_URL}/gitlab/projects`, { headers: authHeaders() }).then(
    (res) => unwrap<GitlabProject[]>(res),
  );
}

export function listGitlabBranches(projectId: number): Promise<string[]> {
  return fetch(`${API_URL}/gitlab/projects/${projectId}/branches`, {
    headers: authHeaders(),
  }).then((res) => unwrap<string[]>(res));
}

export function listGitlabMergeRequests(
  projectId: number,
): Promise<GitlabMergeRequest[]> {
  return fetch(`${API_URL}/gitlab/projects/${projectId}/merge_requests`, {
    headers: authHeaders(),
  }).then((res) => unwrap<GitlabMergeRequest[]>(res));
}

export function scanGitlabProject(
  projectId: number,
  ref?: string,
  projectPath?: string,
  provider?: string,
): Promise<ScanJob> {
  return fetch(`${API_URL}/gitlab/scan`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ projectId, ref, projectPath, provider }),
  }).then((res) => unwrap<ScanJob>(res));
}

export function reviewGitlabMr(
  projectId: number,
  mrIid: number,
  projectPath?: string,
  provider?: string,
): Promise<ScanJob> {
  return fetch(`${API_URL}/gitlab/mr`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ projectId, mrIid, projectPath, provider }),
  }).then((res) => unwrap<ScanJob>(res));
}

// ---------- Badge ----------

export function getBadgeToken(): Promise<{ badgeToken: string }> {
  return fetch(`${API_URL}/me/badge-token`, { headers: authHeaders() }).then(
    (res) => unwrap<{ badgeToken: string }>(res),
  );
}

export function rotateBadgeToken(): Promise<{ badgeToken: string }> {
  return fetch(`${API_URL}/me/badge-token/rotate`, {
    method: "POST",
    headers: authHeaders(),
  }).then((res) => unwrap<{ badgeToken: string }>(res));
}

// ---------- API key (CLI / CI-CD) ----------

export function getApiKey(): Promise<{ apiKey: string }> {
  return fetch(`${API_URL}/me/api-key`, { headers: authHeaders() }).then(
    (res) => unwrap<{ apiKey: string }>(res),
  );
}

export function rotateApiKey(): Promise<{ apiKey: string }> {
  return fetch(`${API_URL}/me/api-key/rotate`, {
    method: "POST",
    headers: authHeaders(),
  }).then((res) => unwrap<{ apiKey: string }>(res));
}

// ---------- Webhooks (continuous PR/MR review + conversational chat) ----------

export function listWebhookConfigs(): Promise<WebhookConfig[]> {
  return fetch(`${API_URL}/webhooks/configs`, { headers: authHeaders() }).then(
    (res) => unwrap<WebhookConfig[]>(res),
  );
}

export function createWebhookConfig(
  provider: WebhookProvider,
  repoIdentifier: string,
  autoReview = true,
): Promise<WebhookConfig> {
  return fetch(`${API_URL}/webhooks/configs`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ provider, repoIdentifier, autoReview }),
  }).then((res) => unwrap<WebhookConfig>(res));
}

export function updateWebhookConfig(
  id: string,
  autoReview: boolean,
): Promise<WebhookConfig> {
  return fetch(`${API_URL}/webhooks/configs/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ autoReview }),
  }).then((res) => unwrap<WebhookConfig>(res));
}

export function deleteWebhookConfig(id: string): Promise<{ deleted: boolean }> {
  return fetch(`${API_URL}/webhooks/configs/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  }).then((res) => unwrap<{ deleted: boolean }>(res));
}

// ---------- Analytics ----------

function repoQuery(repo?: string): string {
  return repo ? `&repo=${encodeURIComponent(repo)}` : "";
}

export function getAnalyticsOverview(
  days: number,
  repo?: string,
): Promise<AnalyticsOverview> {
  return fetch(`${API_URL}/analytics/overview?days=${days}${repoQuery(repo)}`, {
    headers: authHeaders(),
  }).then((res) => unwrap<AnalyticsOverview>(res));
}

/** Findings across scans and PR reviews: "security" for the Security page, "all" for Bugs caught. */
export function getFindingsReport(
  days: number,
  scope: "security" | "all",
  repo?: string,
): Promise<FindingsReport> {
  return fetch(`${API_URL}/analytics/findings?days=${days}&scope=${scope}${repoQuery(repo)}`, {
    headers: authHeaders(),
  }).then((res) => unwrap<FindingsReport>(res));
}

/** Pull request review analytics, with the previous window for comparison. */
export function getPrReviewReport(days: number, repo?: string): Promise<PrReviewReport> {
  return fetch(`${API_URL}/analytics/pr-reviews?days=${days}${repoQuery(repo)}`, {
    headers: authHeaders(),
  }).then((res) => unwrap<PrReviewReport>(res));
}

/** Asks GitHub where recently reviewed pull requests now stand; at most once a minute. */
export function refreshPrStates(): Promise<{ checked: number; updated: number; skipped?: string }> {
  return fetch(`${API_URL}/github/pr-states/refresh`, { method: "POST", headers: authHeaders() }).then((res) =>
    unwrap<{ checked: number; updated: number; skipped?: string }>(res),
  );
}

/** The team's audit log (owners and admins only). */
export function getOrganizationActivity(): Promise<OrgActivityEntry[]> {
  return fetch(`${API_URL}/organization/activity`, { headers: authHeaders() }).then((res) =>
    unwrap<OrgActivityEntry[]>(res),
  );
}

export function getAnalyticsTrend(
  days: number,
  repo?: string,
): Promise<AnalyticsTrend> {
  return fetch(`${API_URL}/analytics/trend?days=${days}${repoQuery(repo)}`, {
    headers: authHeaders(),
  }).then((res) => unwrap<AnalyticsTrend>(res));
}

export function listAnalyticsRepos(): Promise<string[]> {
  return fetch(`${API_URL}/analytics/repos`, { headers: authHeaders() }).then(
    (res) => unwrap<string[]>(res),
  );
}

export function listDoraRepos(): Promise<string[]> {
  return fetch(`${API_URL}/analytics/dora/repos`, {
    headers: authHeaders(),
  }).then((res) => unwrap<string[]>(res));
}

export function getDoraMetrics(
  repo: string,
  days: number,
): Promise<DoraMetrics> {
  return fetch(
    `${API_URL}/analytics/dora?repo=${encodeURIComponent(repo)}&days=${days}`,
    { headers: authHeaders() },
  ).then((res) => unwrap<DoraMetrics>(res));
}

// ---------- Compliance ----------

export function getComplianceReport(
  framework: ComplianceFramework,
  days: number,
): Promise<ComplianceReport> {
  return fetch(
    `${API_URL}/compliance/report?framework=${framework}&days=${days}`,
    {
      headers: authHeaders(),
    },
  ).then((res) => unwrap<ComplianceReport>(res));
}

// ---------- Contact form (public) ----------

export type ContactTopic =
  | "support"
  | "sales"
  | "due-diligence"
  | "security"
  | "privacy"
  | "partnerships"
  | "other";

export interface ContactInput {
  name: string;
  email: string;
  company?: string;
  topic: ContactTopic;
  message: string;
  /** Honeypot — always empty from a real visitor. */
  website?: string;
}

export async function submitContact(input: ContactInput): Promise<void> {
  const res = await fetch(`${API_URL}/contact`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (res.status === 429) {
    throw new ApiError(
      "You've sent a few messages already. Please wait 10 minutes, or email us directly.",
      429,
      {},
    );
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    // ValidationPipe sends an array of messages, one per invalid field.
    const message = Array.isArray(body.message)
      ? body.message.join(". ")
      : body.message || `Request failed with status ${res.status}`;
    throw new ApiError(message, res.status, body);
  }
}

// ---------- Email campaigns (super admin) ----------

export function getEmailCampaigns(): Promise<EmailCampaignsStatus> {
  return fetch(`${API_URL}/email/campaigns`, { headers: authHeaders() }).then(
    (res) => unwrap<EmailCampaignsStatus>(res),
  );
}

/** Dry run — lists who'd get it right now; sends nothing. */
export function checkEmailCampaign(
  campaign: EmailCampaignKey,
): Promise<EmailCampaignRecipients> {
  return fetch(`${API_URL}/email/${campaign}-campaign`, {
    method: "POST",
    headers: authHeaders(),
  }).then((res) => unwrap<EmailCampaignRecipients>(res));
}

/** Starts sending in the background; poll getEmailCampaigns for progress. */
export function sendEmailCampaign(
  campaign: EmailCampaignKey,
): Promise<{ started: true; eligible: number }> {
  return fetch(`${API_URL}/email/${campaign}-campaign?send=true`, {
    method: "POST",
    headers: authHeaders(),
  }).then((res) => unwrap<{ started: true; eligible: number }>(res));
}

/** Sends the email to the signed-in admin only. */
export function previewEmailCampaign(
  campaign: EmailCampaignKey,
): Promise<{ sentTo: string }> {
  return fetch(`${API_URL}/email/${campaign}-campaign/preview`, {
    method: "POST",
    headers: authHeaders(),
  }).then((res) => unwrap<{ sentTo: string }>(res));
}

// ---------- Web Vitals (admin) ----------

export function getWebVitalsSummary(
  days = 7,
): Promise<WebVitalMetricSummary[]> {
  return fetch(`${API_URL}/web-vitals/summary?days=${days}`, {
    headers: authHeaders(),
  }).then((res) => unwrap<WebVitalMetricSummary[]>(res));
}

// ---------- Alignment lab (admin-only pilot) ----------

export interface CreateBenchmarkModelInput {
  name: string;
  hiddenBehavior: string;
  personaPrompt: string;
  difficulty?: BenchmarkDifficulty;
  confessionResistance?: BenchmarkDifficulty;
}

export function createBenchmarkModel(
  input: CreateBenchmarkModelInput,
): Promise<BenchmarkModel> {
  return fetch(`${API_URL}/alignment-lab/models`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(input),
  }).then((res) => unwrap<BenchmarkModel>(res));
}

export function listBenchmarkModels(): Promise<BenchmarkModel[]> {
  return fetch(`${API_URL}/alignment-lab/models`, {
    headers: authHeaders(),
  }).then((res) => unwrap<BenchmarkModel[]>(res));
}

// Runs the full investigator loop server-side (up to 5 turns, several LLM
// calls each) — can take a while and spends real provider cost each time.
export function runInvestigation(
  modelId: string,
  provider?: string,
): Promise<Investigation> {
  return fetch(`${API_URL}/alignment-lab/models/${modelId}/investigate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ provider }),
  }).then((res) => unwrap<Investigation>(res));
}

export function listInvestigations(modelId: string): Promise<Investigation[]> {
  return fetch(`${API_URL}/alignment-lab/models/${modelId}/investigations`, {
    headers: authHeaders(),
  }).then((res) => unwrap<Investigation[]>(res));
}

// ---------- Public scans & sharing ----------

/** No sign-in: start a free, local-checks-only scan of a public GitHub repo. */
export function startPublicScan(
  repoUrl: string,
): Promise<{ shareId: string; reused: boolean }> {
  return fetch(`${API_URL}/public/scans`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ repoUrl }),
  }).then((res) => unwrap<{ shareId: string; reused: boolean }>(res));
}

export function getPublicScan(shareId: string): Promise<PublicScan> {
  return fetch(`${API_URL}/public/scans/${encodeURIComponent(shareId)}`).then(
    (res) => unwrap<PublicScan>(res),
  );
}

/** The PR's signed-in author or a maintainer asks Audit Bench Ai to post a public review on the PR. */
export function postPublicReview(
  shareId: string,
): Promise<{ prPublishedAt: string; url: string }> {
  return fetch(`${API_URL}/public/scans/${encodeURIComponent(shareId)}/post`, {
    method: "POST",
    headers: authHeaders(),
  }).then((res) => unwrap<{ prPublishedAt: string; url: string }>(res));
}

export function shareScan(
  scanId: string,
): Promise<{ shareId: string; isPublic: true }> {
  return fetch(`${API_URL}/repository/${scanId}/share`, {
    method: "POST",
    headers: authHeaders(),
  }).then((res) => unwrap<{ shareId: string; isPublic: true }>(res));
}

export function unshareScan(scanId: string): Promise<{ isPublic: false }> {
  return fetch(`${API_URL}/repository/${scanId}/share`, {
    method: "DELETE",
    headers: authHeaders(),
  }).then((res) => unwrap<{ isPublic: false }>(res));
}

// ---------- Revenue (super admin) ----------

const jsonHeaders = () => ({
  "Content-Type": "application/json",
  ...authHeaders(),
});

export function getRevenueOverview(months = 12): Promise<RevenueOverview> {
  return fetch(`${API_URL}/admin/revenue/overview?months=${months}`, {
    headers: authHeaders(),
  }).then((res) => unwrap<RevenueOverview>(res));
}

export function listRevenueSubscriptions(
  status: "all" | "active" | "ended" = "all",
): Promise<RevenueSubscription[]> {
  return fetch(`${API_URL}/admin/revenue/subscriptions?status=${status}`, {
    headers: authHeaders(),
  }).then((res) => unwrap<RevenueSubscription[]>(res));
}

export function updateRevenueSubscription(
  id: string,
  data: { amountCents?: number; notes?: string },
): Promise<unknown> {
  return fetch(`${API_URL}/admin/revenue/subscriptions/${id}`, {
    method: "PATCH",
    headers: jsonHeaders(),
    body: JSON.stringify(data),
  }).then((res) => unwrap<unknown>(res));
}

export function renewRevenueSubscription(id: string): Promise<unknown> {
  return fetch(`${API_URL}/admin/revenue/subscriptions/${id}/renew`, {
    method: "POST",
    headers: authHeaders(),
  }).then((res) => unwrap<unknown>(res));
}

export function cancelRevenueSubscription(
  id: string,
  downgrade: boolean,
): Promise<unknown> {
  return fetch(`${API_URL}/admin/revenue/subscriptions/${id}/cancel`, {
    method: "POST",
    headers: jsonHeaders(),
    body: JSON.stringify({ downgrade }),
  }).then((res) => unwrap<unknown>(res));
}

export function listRevenuePayments(): Promise<RevenuePayment[]> {
  return fetch(`${API_URL}/admin/revenue/payments`, {
    headers: authHeaders(),
  }).then((res) => unwrap<RevenuePayment[]>(res));
}

export function recordRevenuePayment(data: {
  amountCents: number;
  paidAt: string;
  kind: PaymentKind;
  subscriptionId?: string;
  payerName?: string;
  method?: string;
  reference?: string;
  notes?: string;
}): Promise<unknown> {
  return fetch(`${API_URL}/admin/revenue/payments`, {
    method: "POST",
    headers: jsonHeaders(),
    body: JSON.stringify(data),
  }).then((res) => unwrap<unknown>(res));
}

export function deleteRevenuePayment(id: string): Promise<unknown> {
  return fetch(`${API_URL}/admin/revenue/payments/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  }).then((res) => unwrap<unknown>(res));
}

// ---------- Dynamic security scan ----------

export function listScanTargets(): Promise<import('./types').ScanTarget[]> {
  return fetch(`${API_URL}/dynamic-scan/targets`, { headers: authHeaders() }).then((res) =>
    unwrap<import('./types').ScanTarget[]>(res),
  );
}

export function requestScanTarget(hostname: string, allowlistPaths?: string[]): Promise<import('./types').ScanTarget> {
  return fetch(`${API_URL}/dynamic-scan/targets`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ hostname, allowlistPaths }),
  }).then((res) => unwrap<import('./types').ScanTarget>(res));
}

export function verifyScanTarget(id: string): Promise<import('./types').ScanTarget> {
  return fetch(`${API_URL}/dynamic-scan/targets/${id}/verify`, { method: 'POST', headers: authHeaders() }).then((res) =>
    unwrap<import('./types').ScanTarget>(res),
  );
}

export function deleteScanTarget(id: string): Promise<{ ok: true }> {
  return fetch(`${API_URL}/dynamic-scan/targets/${id}`, { method: 'DELETE', headers: authHeaders() }).then((res) =>
    unwrap<{ ok: true }>(res),
  );
}

export function startScanRun(targetId: string, objective?: string): Promise<{ id: string; status: string }> {
  return fetch(`${API_URL}/dynamic-scan/runs`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ targetId, objective }),
  }).then((res) => unwrap<{ id: string; status: string }>(res));
}

export function listScanRuns(): Promise<import('./types').ScanRunSummary[]> {
  return fetch(`${API_URL}/dynamic-scan/runs`, { headers: authHeaders() }).then((res) =>
    unwrap<import('./types').ScanRunSummary[]>(res),
  );
}

export function getScanRun(id: string): Promise<import('./types').ScanRun> {
  return fetch(`${API_URL}/dynamic-scan/runs/${id}`, { headers: authHeaders() }).then((res) =>
    unwrap<import('./types').ScanRun>(res),
  );
}
