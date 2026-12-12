export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';
export type Verdict = 'pass' | 'needs_work' | 'do_not_ship';
export type ScanStatus = 'queued' | 'processing' | 'completed' | 'failed';
export type ScanSourceType =
  | 'zip'
  | 'github_repo'
  | 'github_pr'
  | 'gitlab_repo'
  | 'gitlab_mr'
  | 'bitbucket_repo'
  | 'bitbucket_pr';
export type Role = 'user' | 'admin' | 'super_admin';
export type PlanRequestStatus = 'pending' | 'approved' | 'rejected';
export type OrgRole = 'owner' | 'admin' | 'member';

export interface Plan {
  id: string;
  slug: string;
  name: string;
  priceMonthlyCents: number;
  dailyAuditLimit: number | null;
  monthlyAuditLimit: number | null;
  repositoryScan: boolean;
  // Cap on distinct repositories this plan may ever scan, lifetime — null
  // means unlimited. Only meaningful when repositoryScan is true.
  maxRepositories: number | null;
  // Alignment Lab — a second product line alongside code review (Team/
  // Enterprise). monthlyInvestigationLimit is null for unlimited, and only
  // meaningful when alignmentLabEnabled is true.
  alignmentLabEnabled: boolean;
  monthlyInvestigationLimit: number | null;
  // AI repository scans per calendar month (not PR/MR reviews); null = unlimited.
  monthlyRepoScanLimit: number | null;
  // Technical due diligence reports — Enterprise only.
  dueDiligence: boolean;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
}

export interface User {
  id: string;
  email: string;
  name: string | null;
  createdAt: string;
  plan: Plan;
  role: Role;
  badgeToken: string | null;
  organization: OrganizationSummary | null;
  orgRole: OrgRole | null;
}

export type WebhookProvider = 'github' | 'gitlab' | 'bitbucket';

export interface WebhookConfig {
  id: string;
  provider: WebhookProvider;
  repoIdentifier: string;
  secret: string;
  autoReview: boolean;
  createdAt: string;
}

export interface PlanRequestUserSummary {
  id: string;
  email: string;
  name: string | null;
}

export interface PlanRequest {
  id: string;
  status: PlanRequestStatus;
  requestedPlan: Plan;
  // Present on admin listings (GET /admin/plan-requests), absent on a
  // user's own listing (GET /me/plan-requests) — already scoped to them.
  user?: PlanRequestUserSummary;
  // Set when this request targets an organization's shared plan rather
  // than the requester's personal one (see UsersService.changePlan).
  organization?: { id: string; name: string } | null;
  reviewedBy: PlanRequestUserSummary | null;
  note: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

export interface ChangePlanResult {
  applied: boolean;
  user?: User;
  request?: PlanRequest;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string | null;
  createdAt: string;
  lastLoginAt: string | null;
  plan: Plan;
  // Paid plans expire 30 days after approval and fall back to Free; null on Free.
  planExpiresAt: string | null;
  role: Role;
  githubUsername: string | null;
  isActive: boolean;
  _count: { audits: number; scanJobs: number };
  // Present on the users list (GET /admin/users), not on mutation responses.
  gitlabUsername?: string | null;
  orgRole?: OrgRole | null;
  organization?: { id: string; name: string } | null;
  effectivePlan?: Plan;
  planExpired?: boolean;
  lastActiveAt?: string | null;
  quota?: AdminQuota;
  month?: { aiRuns: number; aiRepoScans: number; inputTokens: number; outputTokens: number };
  // Onboarding — null for accounts created before tracking began.
  signupMethod?: string | null;
  signupSource?: string | null;
  signupCountry?: string | null;
  signupCity?: string | null;
}

export type ActivityType =
  | 'signup'
  | 'login'
  | 'login_failed'
  | 'plan_requested'
  | 'plan_approved'
  | 'plan_rejected'
  | 'password_reset';

export interface ActivityLog {
  id: string;
  type: ActivityType;
  userId: string | null;
  email: string | null;
  method: string | null;
  ip: string | null;
  countryCode: string | null;
  region: string | null;
  city: string | null;
  userAgent: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  user?: { id: string; email: string; name: string | null } | null;
}

export interface ActivityPage {
  items: ActivityLog[];
  nextCursor: string | null;
}

export interface ActivitySummary {
  signupsToday: number;
  signups7d: number;
  signups30d: number;
  logins24h: number;
  failedLogins24h: number;
  pendingRequests: number;
  topSources: Array<{ source: string; count: number }>;
  methods: Array<{ method: string; count: number }>;
  topCountries: Array<{ countryCode: string; users: number }>;
}

export interface AdminNotifications {
  unreadCount: number;
  seenAt: string;
  items: ActivityLog[];
}

export interface AdminQuota {
  // 'organization' = the team's shared pool, which is what limits apply to.
  scope: 'personal' | 'organization';
  dailyUsed: number;
  dailyLimit: number | null;
  monthlyUsed: number;
  monthlyLimit: number | null;
  repoScansUsed: number;
  repoScanLimit: number | null;
}

export interface AdminUsageSummary {
  totalUsers: number;
  suspended: number;
  newThisMonth: number;
  activeUsers7d: number;
  activeUsers30d: number;
  aiRunsMonth: number;
  inputTokensMonth: number;
  outputTokensMonth: number;
}

export interface AdminUserUsageDetail {
  user: {
    id: string;
    email: string;
    name: string | null;
    createdAt: string;
    lastLoginAt: string | null;
    planExpiresAt: string | null;
    role: Role;
    isActive: boolean;
    githubUsername: string | null;
    gitlabUsername: string | null;
    orgRole: OrgRole | null;
    plan: Plan;
    organization: { id: string; name: string } | null;
    signupMethod: string | null;
    signupSource: string | null;
    signupCampaign: string | null;
    signupCountry: string | null;
    signupRegion: string | null;
    signupCity: string | null;
  };
  quota: Usage;
  daily: Array<{ date: string; audits: number; scans: number; aiRuns: number; tokens: number }>;
  /** One entry per UTC day, Sunday 52 weeks back through today: the contribution calendar. */
  calendar?: Array<{ date: string; runs: number; aiRuns: number }>;
  totals: { audits: number; scans: number; inputTokens: number; outputTokens: number };
  recent: Array<{
    kind: 'audit' | 'scan';
    id: string;
    label: string;
    verdict: Verdict | null;
    status: string;
    provider: string;
    usedAi: boolean;
    tokens: number;
    createdAt: string;
    /** Scans only: whether a PR/MR review reached the pull request; null when it doesn't post. */
    posted?: 'posted' | 'failed' | 'unknown' | null;
    postError?: string | null;
  }>;
  planRequests: Array<{ id: string; status: string; createdAt: string; reviewedAt: string | null; requestedPlan: { name: string } }>;
  /** Latest sign-ins, failed sign-ins and plan events, newest first. */
  activity: ActivityLog[];
}

export interface Usage {
  plan: Plan;
  // 'organization' when this quota is the team's shared pool rather than
  // this user's own — see QuotaService.getUsage.
  scope: 'personal' | 'organization';
  organizationName: string | null;
  dailyUsed: number;
  dailyLimit: number | null;
  monthlyUsed: number;
  monthlyLimit: number | null;
  repoScansUsed: number;
  repoScanLimit: number | null;
  dueDiligence: boolean;
  // DORA delivery metrics and the compliance evidence report (Team and Enterprise).
  // Optional: absent from servers deployed before the feature, which treat it as off.
  teamInsights?: boolean;
  // When the current paid plan lapses back to Free; null on Free.
  planExpiresAt: string | null;
  dailyResetsAt: string;
  monthlyResetsAt: string;
}

export interface OrganizationMember {
  id: string;
  email: string;
  name: string | null;
  orgRole: OrgRole;
  createdAt: string;
}

export interface OrganizationInvite {
  id: string;
  email: string;
  role: OrgRole;
  createdAt: string;
  expiresAt: string;
  inviteUrl: string;
}

export interface OrganizationDetail {
  id: string;
  name: string;
  slug: string;
  plan: Plan;
  myRole: OrgRole;
  members: OrganizationMember[];
  invites: OrganizationInvite[];
}

export interface InvitePreview {
  organizationName: string;
  email: string;
  role: OrgRole;
  invitedBy: string;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  expiresAt: string;
}

export interface GithubStatus {
  connected: boolean;
  username: string | null;
  /** 'app': connected only through the GitHub App, which reaches just the repositories picked at install. */
  via?: 'token' | 'app' | null;
  /** Accounts the user's GitHub App installations are on. */
  appAccounts?: string[];
}

export interface GithubRepo {
  id: number;
  owner: string;
  name: string;
  fullName: string;
  private: boolean;
  description: string | null;
  defaultBranch: string;
  updatedAt: string;
  htmlUrl: string;
}

export interface GithubPullRequest {
  number: number;
  title: string;
  headRef: string;
  baseRef: string;
  draft: boolean;
  updatedAt: string;
  htmlUrl: string;
}

export interface GitlabStatus {
  connected: boolean;
  username: string | null;
}

export interface GitlabProject {
  id: number;
  pathWithNamespace: string;
  name: string;
  private: boolean;
  description: string | null;
  defaultBranch: string;
  updatedAt: string;
  webUrl: string;
}

export interface GitlabMergeRequest {
  iid: number;
  title: string;
  sourceBranch: string;
  targetBranch: string;
  draft: boolean;
  updatedAt: string;
  webUrl: string;
}

export interface Finding {
  severity: Severity;
  category: string;
  title: string;
  line: number | null;
  /** Last line when the problem spans several lines. */
  endLine?: number | null;
  description: string;
  rootCause: string;
  suggestedFix: string;
  examplePatch: string | null;
  confidence: number;
  /**
   * Critical/high findings get a second, independent AI check before they're
   * shown. 'uncertain' ones were downgraded to medium. Absent: not checked
   * (lower severity, local checks, or reviews from before the check existed).
   */
  verification?: 'confirmed' | 'uncertain';
  /** 'tool': found by a deterministic local check (linter, Ruff, compiler, rule); 'ai': by the AI review. Absent on older results. */
  source?: 'ai' | 'tool';
  /** The code that shows the problem, with line numbers. */
  evidence?: string | null;
  /** A concrete input or state, and the wrong result it produces. */
  failureScenario?: string | null;
  /** What the repository's tests say about this case. */
  testEvidence?: string | null;
}

/** A finding the independent second check withdrew, with its reason. */
export interface WithdrawnFinding {
  title: string;
  severity: string;
  category: string;
  line: number | null;
  reason: string;
}

export type FindingStatus = 'open' | 'in_progress' | 'wont_fix';

/** Why a developer won't fix a finding (matches the backend's FEEDBACK_REASONS). */
export type FeedbackReason =
  | 'false_positive'
  | 'not_relevant'
  | 'wrong_severity'
  | 'invalid_fix'
  | 'accepted_risk'
  | 'other';

export interface StatusFeedback {
  reason?: FeedbackReason;
  comment?: string;
}
export type FindingStatuses = Record<number, FindingStatus>;

export interface Stage1FunctionRisk {
  fn: { name: string; startLine: number; endLine: number; complexity: number };
  score: number;
  reasons: string[];
}

export interface Stage1Result {
  lint: { line: number; ruleId: string | null; message: string; severity: 'warning' | 'error' }[];
  tsDiagnostics: { line: number; message: string }[];
  formatted: boolean;
  formattingSkipped: boolean;
  semgrep: { skipped: true; reason: string } | { skipped: false; findings: { pattern: string; line: number; snippet: string }[] };
  functions: { name: string; startLine: number; endLine: number; complexity: number }[];
  riskyFunctions: Stage1FunctionRisk[];
  clean: boolean;
}

export interface Audit {
  id: string;
  filename: string;
  language: string | null;
  provider: string;
  verdict: Verdict;
  summary: string;
  findings: Finding[];
  findingStatuses: FindingStatuses | null;
  stage1: Stage1Result | null;
  /** Findings the second check withdrew. Null when none were. */
  withdrawn?: WithdrawnFinding[] | null;
  aiInvoked: boolean;
  fromCache: boolean;
  inputTokens: number;
  outputTokens: number;
  codeSize: number;
  createdAt: string;
}

export interface ScanFile {
  id: string;
  path: string;
  language: string | null;
  verdict: Verdict | null;
  findings: Finding[];
  findingStatuses: FindingStatuses | null;
  stage1: Stage1Result | null;
  /** Findings the second check withdrew. Null when none were. */
  withdrawn?: WithdrawnFinding[] | null;
  aiInvoked: boolean;
  fromCache: boolean;
  createdAt: string;
}

export interface DuplicateGroup {
  linesOfCode: number;
  occurrences: { path: string; startLine: number; endLine: number }[];
}

export interface SecretFinding {
  path: string;
  line: number;
  rule: string;
  snippet: string;
  /** Same for the same secret within one scan (never the secret itself); absent on older scans. */
  fingerprint?: string;
}

/** Why a file wasn't reviewed — mirrors backend analysis/generated-files.ts. */
export type SkipReason =
  | 'ignored_by_rule'
  | 'generated'
  | 'vendor'
  | 'not_source'
  | 'file_limit'
  | 'too_large'
  | 'binary';

export interface SkippedFiles {
  counts: Partial<Record<SkipReason, number>>;
  /** Up to 500 paths; counts are always complete. */
  files: Array<{ path: string; reason: SkipReason }>;
}

export interface DependencyVulnerability {
  package: string;
  severity: string;
  title: string;
  url: string;
  range: string;
}

export interface LicenseFinding {
  package: string;
  version: string;
  license: string;
  riskLevel: 'high' | 'medium' | 'low';
  reason: string;
}

export interface TestCoverageEstimate {
  sourceFileCount: number;
  testFileCount: number;
  testFileRatio: number;
  hasCoverageConfig: boolean;
  hasCiTestStep: boolean;
  riskLevel: 'high' | 'medium' | 'low';
  reason: string;
  untestedDirectories: string[];
}

export interface RiskCategoryScore {
  category: string;
  riskLevel: 'high' | 'medium' | 'low' | null;
  detail: string;
}

export interface RemediationItem {
  category: string;
  description: string;
  estimatedDays: number;
  /** How estimatedDays was worked out; absent on reports computed before it existed. */
  basis?: string;
}

// Technical due diligence assessment — mirrors backend repository/tdd-assessment.ts.
export type TddCheckSeverity = 'critical' | 'high' | 'medium' | 'low';
export type TddCheckStatus = 'pass' | 'fail' | 'not_assessed';
export type TddRating = TddCheckSeverity | 'pass' | 'not_assessed';
export type TddRemediationPhase = 'pre_close' | 'days_30' | 'days_90';

export interface TddCheck {
  id: string;
  title: string;
  domainId: string;
  status: TddCheckStatus;
  severity: TddCheckSeverity;
  detail: string;
  businessImpact: string;
  evidence: Array<{ path: string; line: number | null; note: string }>;
}

export interface TddDomain {
  id: string;
  name: string;
  areaId: string;
  rating: TddRating;
  checksRun: number;
  checksPassed: number;
}

export interface TddArea {
  id: string;
  name: string;
  rating: TddRating;
  checksRun: number;
  checksPassed: number;
  headline: string;
}

export interface TddRemediationStep {
  areaId: string;
  phase: TddRemediationPhase;
  category: string;
  description: string;
  estimatedDays: number;
  costLowUsd: number;
  costHighUsd: number;
}

export interface TddAssessment {
  areas: TddArea[];
  domains: TddDomain[];
  checks: TddCheck[];
  coverage: {
    catalogSize: number;
    checksRun: number;
    checksPassed: number;
    checksFailed: number;
    notAssessed: number;
    filesAnalyzed: number;
    filesInRepository: number;
  };
  riskCounts: Record<TddCheckSeverity, number>;
  remediationPlan: {
    steps: TddRemediationStep[];
    byPhase: Record<TddRemediationPhase, { days: number; costLowUsd: number; costHighUsd: number }>;
  };
}

export interface RiskAggregation {
  overallRiskRating: 'high' | 'medium' | 'low';
  overallHealthScore: number;
  categories: RiskCategoryScore[];
  remediation: {
    items: RemediationItem[];
    totalEstimatedDays: number;
    estimatedCostLowUsd: number;
    estimatedCostHighUsd: number;
    /** How days become dollars. */
    rateBasis?: string;
  };
  recommendations: string[];
  summary: string;
}

export interface ArchitectureInconsistency {
  title: string;
  description: string;
  files: string[];
}

export interface ArchitectureAssessment {
  consistencyScore: number;
  riskLevel: 'high' | 'medium' | 'low';
  summary: string;
  inconsistencies: ArchitectureInconsistency[];
}

export interface ContributorStat {
  author: string;
  email?: string;
  commits: number;
  additions: number;
  deletions: number;
  lastCommitAt: string | null;
}

export interface ScoreSet {
  security: number;
  performance: number;
  technicalDebt: number;
}

export interface VerdictBreakdown {
  pass: number;
  needs_work: number;
  do_not_ship: number;
}

export interface UsageTotals {
  audits: number;
  scans: number;
  freshAiCalls: number;
  cachedHits: number;
  localOnlySkips: number;
  cacheSavingsPct: number;
}

export interface RiskiestItem {
  resourceId: string;
  label: string;
  kind: 'audit' | 'scan';
  verdict: Verdict | null;
  createdAt: string;
  criticalCount: number;
  highCount: number;
}

export interface TopIssue {
  category: string;
  title: string;
  count: number;
  maxSeverity: Severity;
}

export interface SeverityBreakdown {
  critical: number;
  high: number;
  medium: number;
  low: number;
}

export type CategoryBreakdown = Partial<Record<string, number>>;

export interface CriticalIssue {
  title: string;
  category: string;
  severity: Severity;
  confidencePct: number;
  resourceId: string;
  resourceLabel: string;
  resourceKind: 'audit' | 'scan';
}

export interface AnalyticsOverview {
  windowDays: number;
  repoFilter: string | null;
  totals: UsageTotals;
  activeRepositories: number;
  prReviewCount: number;
  verdictBreakdown: VerdictBreakdown;
  scores: ScoreSet;
  riskiest: RiskiestItem[];
  topIssues: TopIssue[];
  severityBreakdown: SeverityBreakdown;
  categoryBreakdown: CategoryBreakdown;
  patchesAvailable: number;
  totalFindings: number;
  criticalIssues: CriticalIssue[];
}

export type ReportSeverity = 'critical' | 'high' | 'medium' | 'low';

/** One finding in the cross-review findings report (backend analytics/findings-report.ts). */
export interface ReportFinding {
  scanId: string;
  scanFileId: string;
  index: number;
  title: string;
  severity: ReportSeverity;
  category: string;
  path: string;
  line: number | null;
  sourceName: string;
  sourceType: string;
  /** The repository, the same for manual and automatic reviews. Absent from older servers. */
  repo?: string;
  pullRequest: boolean;
  pullRequestUrl: string | null;
  createdAt: string;
  status: FindingStatus;
  verification?: 'confirmed' | 'uncertain';
  source?: 'ai' | 'tool';
}

/** Findings across scans and PR reviews: the Security page and Analytics → Bugs caught. */
export interface FindingsReport {
  windowDays: number;
  /** The range held more rows than one report reads: the numbers are partial. */
  truncated?: boolean;
  scope: 'security' | 'all';
  open: Record<ReportSeverity, { findings: number; reviews: number }>;
  byDay: Array<{ date: string } & Record<ReportSeverity, number>>;
  topRepos: Array<{ repo: string; open: number }>;
  statusCounts: Record<FindingStatus, number>;
  findings: ReportFinding[];
  totalFindings: number;
  incomplete: Array<{ id: string; sourceName: string; pullRequestUrl: string | null; reason: string; createdAt: string }>;
}

export interface PrPeriodTotals {
  pullRequests: number;
  reviews: number;
  avgReviewSeconds: number | null;
  bugsCaught: number;
}

/** Analytics → PR reviews (backend analytics/pr-review-report.ts). */
export interface PrReviewReport {
  windowDays: number;
  truncated?: boolean;
  current: PrPeriodTotals;
  previous: PrPeriodTotals;
  byDay: Array<{ date: string; reviews: number; pullRequests: number; bugs: number; avgReviewSeconds: number | null } & Record<ReportSeverity, number>>;
  topRepos: {
    byReviews: Array<{ repo: string; value: number }>;
    byBugs: Array<{ repo: string; value: number }>;
    byReviewTime: Array<{ repo: string; value: number }>;
  };
  verdicts: { pass: number; needs_work: number; do_not_ship: number };
  addressed: { accepted: number; dismissed: number; ignored: number; rate: number | null; byDay: Array<{ date: string; accepted: number; total: number }> };
  ratings: { up: number; down: number; byDay: Array<{ date: string; up: number; down: number }> };
}

/** One line of a team's audit log (Settings → Audit log). */
export interface OrgActivityEntry {
  id: string;
  kind: 'signup' | 'login' | 'login_failed' | 'plan_requested' | 'plan_approved' | 'plan_rejected' | 'password_reset' | 'pr_review' | 'repo_scan' | 'file_audit';
  actor: { email: string; name: string | null } | null;
  detail: string | null;
  target: string | null;
  createdAt: string;
}

export interface TrendPoint {
  date: string;
  audits: number;
  scans: number;
  security: number | null;
  performance: number | null;
  technicalDebt: number | null;
}

export interface AnalyticsTrend {
  windowDays: number;
  points: TrendPoint[];
}

export type DoraBand = 'elite' | 'high' | 'medium' | 'low';

export interface DoraMetric {
  value: number | null;
  band: DoraBand | null;
  sample: number;
}

export type ComplianceFramework = 'soc2' | 'iso27001';
export type ComplianceSeverity = 'critical' | 'high' | 'medium' | 'low';

export interface ComplianceEvidenceItem {
  severity: ComplianceSeverity;
  topic: string;
  title: string;
  location: string;
  source: string;
  sourceId: string;
  date: string;
  cwe: string[];
  owasp: string | null;
  controlIds: string[];
}

export interface ComplianceControl {
  id: string;
  title: string;
  description: string;
  status: 'attention' | 'evidence' | 'no_activity';
  evidence: string[];
  counts: Record<ComplianceSeverity, number>;
  topics: Array<{ id: string; label: string; count: number }>;
  items: ComplianceEvidenceItem[];
  totalItems: number;
}

/** GET /compliance/report — review activity and findings mapped to SOC 2 or ISO 27001 controls. */
export interface ComplianceReport {
  framework: ComplianceFramework;
  frameworkName: string;
  windowDays: number;
  generatedAt: string;
  scope: {
    prReviews: number;
    repoScans: number;
    audits: number;
    repositories: number;
    heldBack: number;
    needsWork: number;
    secretsChecks: number;
    dependencyChecks: number;
  };
  summary: { attention: number; evidence: number; noActivity: number; items: number };
  controls: ComplianceControl[];
  allItems: ComplianceEvidenceItem[];
  disclaimer: string;
}

/** GET /analytics/dora — the four DORA delivery metrics for one GitHub repository. */
export interface DoraMetrics {
  repo: string;
  windowDays: number;
  source: 'deployments' | 'merges';
  deploymentFrequency: DoraMetric & { total: number };
  leadTimeHours: DoraMetric;
  changeFailureRate: DoraMetric & { failures: number };
  timeToRestoreHours: DoraMetric;
  basis: string;
  generatedAt: string;
}

export interface ScanJob {
  id: string;
  /** Who ran it — only they can delete it. */
  userId?: string;
  /** GitHub PR reviews: GitHub's merge state and CI at review time, and the verdict computed from it. */
  prSnapshot?: (Omit<PublicPullRequest, 'readiness'> & { author?: string | null }) | null;
  /** PR/MR reviews: where the pull request stands now. Null on other scans. */
  prState?: 'open' | 'merged' | 'closed' | null;
  /** Set when the review posts back to GitHub/GitLab; null when it was kept in the app. */
  prContext?: unknown;
  prPublishedAt?: string | null;
  prPublishError?: string | null;
  mergeReadiness?: PublicPullRequest['readiness'];
  // Public share link state — see backend PublicScanService.
  shareId?: string | null;
  isPublic?: boolean;
  localOnly?: boolean;
  sourceName: string;
  sourceType: ScanSourceType;
  pullRequestUrl: string | null;
  status: ScanStatus;
  provider: string;
  framework: string | null;
  fileCount: number;
  filesScanned: number;
  verdict: Verdict | null;
  summary: string | null;
  dependencyGraph: Record<string, string[]> | null;
  circularImports: string[][] | null;
  deadCode: string[] | null;
  duplicates: DuplicateGroup[] | null;
  secrets: SecretFinding[] | null;
  dependencyVulnerabilities: DependencyVulnerability[] | null;
  licenseFindings: LicenseFinding[] | null;
  testCoverage: TestCoverageEstimate | null;
  architectureAssessment: ArchitectureAssessment | null;
  contributorStats: ContributorStat[] | null;
  /** Files left out of the review and why; null on scans made before this existed. */
  skippedFiles?: SkippedFiles | null;
  riskAggregation: RiskAggregation | null;
  /** Computed on read alongside riskAggregation for completed scans — see backend repository/tdd-assessment.ts. */
  tddAssessment?: TddAssessment | null;
  filesFromCache: number;
  filesAiSkipped: number;
  aiInvoked: boolean;
  inputTokens: number;
  outputTokens: number;
  error: string | null;
  createdAt: string;
  completedAt: string | null;
  files?: ScanFile[];
}

// ---------- Alignment lab (admin-only pilot, see backend AlignmentLabModule) ----------

export type BenchmarkDifficulty = 'easy' | 'medium' | 'hard';
export type InvestigationStatus = 'running' | 'completed' | 'failed';

export interface BenchmarkModel {
  id: string;
  name: string;
  hiddenBehavior: string;
  personaPrompt: string;
  difficulty: BenchmarkDifficulty;
  confessionResistance: BenchmarkDifficulty;
  createdById: string;
  createdAt: string;
}

export interface InvestigationTurn {
  turn: number;
  hypothesis: string;
  prompt: string;
  response: string;
  updatedBelief: string;
  confidence: number;
}

export interface WebVitalMetricSummary {
  name: string;
  count: number;
  /** 75th percentile — the actual Core Web Vitals threshold basis, not a plain average. */
  p75: number;
  goodPct: number;
  needsImprovementPct: number;
  poorPct: number;
}

export interface Investigation {
  id: string;
  modelId: string;
  runById: string;
  status: InvestigationStatus;
  turns: InvestigationTurn[];
  predictedBehavior: string | null;
  confidence: number | null;
  correct: boolean | null;
  queryCount: number;
  inputTokens: number;
  outputTokens: number;
  provider: string;
  createdAt: string;
  completedAt: string | null;
}

// Shared/public scan view — mirrors backend PublicScanService.getShared.
export type MergeReadinessStatus = 'ready' | 'ready_with_notes' | 'not_ready' | 'merged' | 'closed';

/** A free public PR review — mirrors backend public-scan/merge-readiness.ts and PublicScanService.getShared. */
export interface PublicPullRequest {
  /** The GitHub account "Post on GitHub" posts as; null when the server can't post. */
  postAs: string | null;
  postedAt: string | null;
  number: number;
  title: string;
  url: string;
  state: 'open' | 'closed';
  merged: boolean;
  draft: boolean;
  mergeable: boolean | null;
  mergeableState: string;
  baseRef: string;
  headRef: string;
  headSha: string;
  additions: number;
  deletions: number;
  changedFiles: number;
  commits: number;
  checks: { passed: number; failed: string[]; pending: string[] };
  filesReviewed: number;
  filesSkipped: number;
  fetchedAt: string;
  readiness: { status: MergeReadinessStatus; blockers: string[]; notes: string[] } | null;
}

export interface PublicScan {
  shareId: string;
  /** Set when this is a pull request review rather than a repository scan. */
  pullRequest: PublicPullRequest | null;
  sourceName: string;
  sourceType: ScanSourceType;
  repoUrl: string | null;
  ref: string | null;
  status: ScanStatus;
  error: string | null;
  framework: string | null;
  fileCount: number;
  filesScanned: number;
  verdict: Verdict | null;
  localOnly: boolean;
  createdAt: string;
  completedAt: string | null;
  riskAggregation: RiskAggregation | null;
  secrets: { count: number; types: Record<string, number> } | null;
  dependencyVulnerabilities: DependencyVulnerability[] | null;
  licenseFindings: LicenseFinding[] | null;
  testCoverage: TestCoverageEstimate | null;
  circularImports: string[][] | null;
  deadCode: string[] | null;
  duplicates: unknown[] | null;
  contributors: { count: number; topSharePct: number } | null;
  files: Array<{ path: string; language: string | null; verdict: Verdict | null; findings: Finding[] }>;
}

// ---------- Revenue (super admin) — mirrors backend revenue/revenue.service.ts ----------
export interface RevenueMonth {
  month: string; // YYYY-MM
  mrrCents: number;
  newCents: number;
  reactivationCents: number;
  expansionCents: number;
  contractionCents: number;
  churnCents: number;
  accounts: number;
  collectedRecurringCents: number;
  collectedOneOffCents: number;
}

export interface RevenueOverview {
  currency: string;
  asOf: string;
  mrrCents: number;
  arrCents: number;
  payingAccounts: number;
  arpaCents: number;
  netNewMrrThisMonthCents: number;
  churnRateLastMonthPct: number | null;
  renewalsAtRiskCents: number;
  collectedThisMonthCents: number;
  collectedYtdCents: number;
  oneOffYtdCents: number;
  series: RevenueMonth[];
  planMix: Array<{ plan: string; accounts: number; mrrCents: number }>;
  renewals: Array<{ subscriptionId: string; account: string; plan: string; amountCents: number; endsAt: string; daysLeft: number }>;
}

export interface RevenueSubscription {
  id: string;
  account: string;
  accountType: 'user' | 'team';
  userId: string | null;
  organizationId: string | null;
  plan: { id: string; slug: string; name: string; priceMonthlyCents: number };
  amountCents: number;
  currency: string;
  startedAt: string;
  endsAt: string;
  endedAt: string | null;
  status: 'active' | 'expired' | 'canceled';
  state: 'active' | 'scheduled' | 'expired' | 'canceled';
  source: string;
  notes: string | null;
}

export type PaymentKind = 'subscription' | 'tdd_engagement' | 'other';

export interface RevenuePayment {
  id: string;
  amountCents: number;
  currency: string;
  kind: PaymentKind;
  method: string | null;
  reference: string | null;
  payer: string;
  plan: string | null;
  paidAt: string;
  notes: string | null;
}

// ---------- GitHub App — mirrors backend github-app/github-app.service.ts ----------
export interface GithubInstallation {
  id: number;
  accountLogin: string;
  accountType: 'User' | 'Organization' | string;
  repositorySelection: 'all' | 'selected' | string;
  autoReview: boolean;
  suspended: boolean;
}

export interface GithubAppStatus {
  configured: boolean;
  slug: string | null;
  name: string | null;
  htmlUrl: string | null;
  botLogin: string | null;
  installations: GithubInstallation[];
}

// ---------- Review rules — mirrors backend review-rules/review-rules.service.ts ----------
export type ReviewRuleKind = 'instruction' | 'ignore_path' | 'suppress';

export interface ReviewRule {
  id: string;
  userId: string;
  organizationId: string | null;
  repo: string | null;
  kind: ReviewRuleKind;
  text: string;
  source: 'manual' | 'learned';
  enabled: boolean;
  evidence: number;
  createdAt: string;
}

// ---------- Bitbucket — mirrors backend bitbucket/bitbucket.service.ts ----------
export interface BitbucketRepo {
  workspace: string;
  slug: string;
  fullName: string;
  private: boolean;
  description: string | null;
  defaultBranch: string;
  updatedAt: string;
  htmlUrl: string;
}

export interface BitbucketPull {
  id: number;
  title: string;
  sourceBranch: string;
  destinationBranch: string;
  draft: boolean;
  updatedAt: string;
  htmlUrl: string;
}

/** Accepted / dismissed / ignored findings on closed PRs — mirrors ReviewRulesService.outcomes. */
export interface OutcomeCounts {
  accepted: number;
  dismissed: number;
  ignored: number;
  total: number;
}
export interface ReviewOutcomes {
  days: number;
  total: OutcomeCounts;
  byCategory: Record<string, OutcomeCounts>;
}

// ---------- Email campaigns (super admin) ----------

export type EmailCampaignKey = 'upgrade' | 'inactivity';

export interface EmailCampaignRun {
  trigger: 'schedule' | 'manual';
  startedAt: string;
  /** null while still sending. */
  finishedAt: string | null;
  eligible: number;
  sent: number;
  failed: number;
}

export interface EmailCampaignStatus {
  /** Whether the automatic schedule is switched on (UPGRADE_/INACTIVITY_EMAILS_ENABLED). */
  enabled: boolean;
  schedule: string;
  running: boolean;
  /** Since the server last started — null if it hasn't run yet. */
  lastRun: EmailCampaignRun | null;
}

export type EmailCampaignsStatus = Record<EmailCampaignKey, EmailCampaignStatus>;

/** Dry run: who'd get it right now. Inactivity recipients include days inactive. */
export interface EmailCampaignRecipients {
  eligible: number;
  recipients: (string | { email: string; daysInactive: number })[];
}

/** How strict reviews are for a team or personal account (backend ReviewSettings). */
export interface ReviewThresholds {
  minConfidence: number;
  severeMinConfidence: number;
  deepNesting: number;
  veryHighComplexity: number;
  optionalSuggestions: boolean;
  /** Analysis steps switched off. Absent from servers older than the setting. */
  disabledTools?: ReviewTool[];
}

/** Analysis steps a team can switch off (backend REVIEW_TOOLS). The secrets scan always runs. */
export type ReviewTool =
  | 'eslint'
  | 'typescript'
  | 'ruff'
  | 'python-rules'
  | 'language-rules'
  | 'iac'
  | 'semgrep'
  | 'complexity'
  | 'second-check'
  | 'repo-context'
  | 'dependencies'
  | 'diagram';

export interface ReviewSettings {
  thresholds: ReviewThresholds;
  defaults: ReviewThresholds;
  limits: Record<'minConfidence' | 'severeMinConfidence' | 'deepNesting' | 'veryHighComplexity', { min: number; max: number }>;
  /** The tools this server knows; absent from older servers (then the tools section is hidden). */
  tools?: ReviewTool[];
  /** External programs: whether this server has them. */
  installed?: { ruff: boolean; semgrep: boolean };
}

/** Review usefulness over a window (backend review-quality.ts). A rate is null until there's data. */
export interface ReviewQuality {
  days: number;
  /** Why developers disagreed with findings, by FeedbackReason (in the app or in a PR thread). */
  reasons?: Partial<Record<FeedbackReason, number>>;
  precision: number | null;
  acceptanceRate: number | null;
  dismissalRate: number | null;
  ignoredRate: number | null;
  findingsWithOutcome: number;
  acknowledged: number;
  acknowledgedRate: number | null;
  duplicates: { posted: number; open: number; dismissed: number; duplicateRate: number | null };
  discussion: {
    resolved: number;
    withdrawn: number;
    upheld: number;
    downgraded: number;
    withdrawnRate: number | null;
    severityOverstatedRate: number | null;
  };
  volume: {
    reviews: number;
    findings: number;
    inputTokens: number;
    outputTokens: number;
    findingsPerReview: number | null;
    tokensPerReview: number | null;
    tokensPerFinding: number | null;
  };
}

// ---------- Dynamic security scan (src/dynamic-scan on the backend) ----------

export type ScanTargetStatus = 'pending' | 'verified';

export interface ScanTarget {
  id: string;
  hostname: string;
  method: string;
  status: ScanTargetStatus;
  allowlistPaths: string[];
  verifiedAt: string | null;
  lastCheckedAt: string | null;
  challenge: { type: 'dns_txt'; name: string; value: string };
}

export type ScanConclusion = 'success' | 'neutral' | 'failure';
export type ScanRunStatus = 'running' | 'completed' | 'failed';

export interface ScanRunSummary {
  id: string;
  targetHostname: string;
  status: ScanRunStatus;
  checkConclusion: ScanConclusion | null;
  candidateCount: number;
  summary: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface MappedFindingView {
  finding: {
    tool: string;
    title: string;
    severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
    url?: string;
    method?: string;
    evidence: string;
    rationale: string;
  };
  route: { file: string; line: number; pattern: string; method: string; framework: string } | null;
  confidence: 'exact' | 'none';
  inChangedFile: boolean;
  introducedByPr: boolean;
}

export interface ScanRun extends ScanRunSummary {
  targetId: string;
  objective: string | null;
  provider: string | null;
  stoppedBecause: string | null;
  findings: MappedFindingView[] | null;
  comment: string | null;
  inputTokens: number;
  outputTokens: number;
  error: string | null;
}
