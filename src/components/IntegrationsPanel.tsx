'use client';

import { useEffect, useState } from 'react';
import {
  API_URL,
  createWebhookConfig,
  deleteWebhookConfig,
  getApiKey,
  getBadgeToken,
  listWebhookConfigs,
  rotateApiKey,
  rotateBadgeToken,
  updateWebhookConfig,
} from '@/lib/api';
import { WebhookConfig, WebhookProvider } from '@/lib/types';

function CopyButton({ value, label = 'Copy' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="shrink-0 cursor-pointer rounded-md border border-ink-line px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-muted-on-ink hover:text-white"
    >
      {copied ? 'Copied!' : label}
    </button>
  );
}

export function BadgeSection() {
  const [token, setToken] = useState<string | null>(null);
  const [repo, setRepo] = useState('');
  const [loading, setLoading] = useState(true);
  const [rotating, setRotating] = useState(false);

  useEffect(() => {
    getBadgeToken()
      .then((r) => setToken(r.badgeToken))
      .finally(() => setLoading(false));
  }, []);

  const handleRotate = async () => {
    if (!confirm('Rotate your badge token? The old badge URL will stop working.')) return;
    setRotating(true);
    try {
      const r = await rotateBadgeToken();
      setToken(r.badgeToken);
    } finally {
      setRotating(false);
    }
  };

  const badgeApiUrl = token
    ? `${API_URL}/badge/${token}/verdict${repo.trim() ? `?repo=${encodeURIComponent(repo.trim())}` : ''}`
    : '';
  const imageUrl = badgeApiUrl ? `https://img.shields.io/endpoint?url=${encodeURIComponent(badgeApiUrl)}` : '';
  const markdown = imageUrl ? `[![Audit Bench Ai](${imageUrl})](${API_URL})` : '';

  return (
    <div className="rounded-lg border border-ink-line bg-ink-soft p-4">
      <h3 className="mb-1 text-sm font-bold text-white">README score badge</h3>
      <p className="mb-3 text-xs text-muted-on-ink">
        Shows the verdict of your most recent completed scan. Drop the markdown into your repo's README.
      </p>

      {loading ? (
        <div className="text-xs text-muted-on-ink">Loading…</div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={repo}
              onChange={(e) => setRepo(e.target.value)}
              placeholder="Optional: scope to owner/repo"
              className="min-w-0 flex-1 rounded-md border border-ink-line bg-ink px-2.5 py-1.5 text-xs text-white outline-none placeholder:text-muted-on-ink/60"
            />
            {imageUrl && <img src={imageUrl} alt="Audit Bench Ai badge preview" className="h-5" />}
          </div>

          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-md border border-ink-line bg-ink px-2.5 py-1.5 font-mono text-[11px] text-muted-on-ink">
              {markdown}
            </code>
            <CopyButton value={markdown} />
          </div>

          <button
            onClick={handleRotate}
            disabled={rotating}
            className="cursor-pointer text-xs font-medium text-muted-on-ink hover:text-white disabled:cursor-wait"
          >
            {rotating ? 'Rotating…' : 'Rotate badge token'}
          </button>
        </div>
      )}
    </div>
  );
}

export function ApiKeySection() {
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [rotating, setRotating] = useState(false);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    getApiKey()
      .then((r) => setApiKey(r.apiKey))
      .finally(() => setLoading(false));
  }, []);

  const handleRotate = async () => {
    if (
      !confirm('Rotate your API key? Any CI pipeline or script using the old key will start failing to authenticate.')
    ) {
      return;
    }
    setRotating(true);
    try {
      const r = await rotateApiKey();
      setApiKey(r.apiKey);
      setRevealed(true);
    } finally {
      setRotating(false);
    }
  };

  const masked = apiKey ? `${apiKey.slice(0, 8)}${'•'.repeat(28)}` : '';
  const ciSnippet = apiKey
    ? `- name: Audit Bench Ai
  run: |
    npm install -g auditbench-cli
    auditbench scan . --fail-on do_not_ship
  env:
    AUDITBENCH_API_KEY: \${{ secrets.AUDITBENCH_API_KEY }}`
    : '';

  return (
    <div className="rounded-lg border border-ink-line bg-ink-soft p-4">
      <h3 className="mb-1 text-sm font-bold text-white">CLI / CI-CD API key</h3>
      <p className="mb-3 text-xs text-muted-on-ink">
        A long-lived credential for the{' '}
        <code className="rounded bg-ink px-1 py-0.5 font-mono text-[11px]">auditbench</code> CLI — use it in a pipeline
        to fail the build when a scan comes back{' '}
        <code className="rounded bg-ink px-1 py-0.5 font-mono text-[11px]">do_not_ship</code>, without ever storing a
        login password in CI.
      </p>

      {loading ? (
        <div className="text-xs text-muted-on-ink">Loading…</div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-md border border-ink-line bg-ink px-2.5 py-1.5 font-mono text-[11px] text-muted-on-ink">
              {revealed ? apiKey : masked}
            </code>
            <button
              onClick={() => setRevealed((v) => !v)}
              className="shrink-0 cursor-pointer rounded-md border border-ink-line px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-muted-on-ink hover:text-white"
            >
              {revealed ? 'Hide' : 'Reveal'}
            </button>
            {apiKey && <CopyButton value={apiKey} />}
          </div>

          <details>
            <summary className="cursor-pointer text-xs text-muted-on-ink hover:text-white">
              GitHub Actions example
            </summary>
            <div className="mt-2 space-y-2">
              <p className="text-xs text-muted-on-ink">
                Add this key as a repo secret named{' '}
                <code className="rounded bg-ink px-1 py-0.5 font-mono">AUDITBENCH_API_KEY</code>, then drop this step
                into <code className="rounded bg-ink px-1 py-0.5 font-mono">.github/workflows/*.yml</code>:
              </p>
              <div className="flex items-start gap-2">
                <pre className="min-w-0 flex-1 overflow-x-auto rounded-md border border-ink-line bg-ink px-3 py-2 font-mono text-[11px] text-muted-on-ink">
                  {ciSnippet}
                </pre>
                <CopyButton value={ciSnippet} />
              </div>
            </div>
          </details>

          <button
            onClick={handleRotate}
            disabled={rotating}
            className="cursor-pointer text-xs font-medium text-muted-on-ink hover:text-white disabled:cursor-wait"
          >
            {rotating ? 'Rotating…' : 'Rotate API key'}
          </button>
        </div>
      )}
    </div>
  );
}

const PROVIDER_LABEL: Record<WebhookProvider, string> = { github: 'GitHub', gitlab: 'GitLab', bitbucket: 'Bitbucket' };

export function WebhookSection() {
  const [configs, setConfigs] = useState<WebhookConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [provider, setProvider] = useState<WebhookProvider>('github');
  const [repoIdentifier, setRepoIdentifier] = useState('');
  const [autoReview, setAutoReview] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justCreated, setJustCreated] = useState<WebhookConfig | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    listWebhookConfigs()
      .then(setConfigs)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load webhooks.'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleCreate = async () => {
    if (!repoIdentifier.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const created = await createWebhookConfig(provider, repoIdentifier.trim(), autoReview);
      setConfigs((prev) => [created, ...prev]);
      setJustCreated(created);
      setRepoIdentifier('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create webhook.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleAutoReview = async (config: WebhookConfig) => {
    setTogglingId(config.id);
    try {
      const updated = await updateWebhookConfig(config.id, !config.autoReview);
      setConfigs((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setJustCreated((prev) => (prev?.id === updated.id ? updated : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update webhook.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Remove this webhook config? Auto-review and @auditbench replies will stop.')) return;
    await deleteWebhookConfig(id);
    setConfigs((prev) => prev.filter((c) => c.id !== id));
    if (justCreated?.id === id) setJustCreated(null);
  };

  return (
    <div className="rounded-lg border border-ink-line bg-ink-soft p-4">
      <h3 className="mb-1 text-sm font-bold text-white">Continuous PR/MR review &amp; chat</h3>
      <p className="mb-3 text-xs leading-relaxed text-muted-on-ink">
        Automatically reviews every new PR/MR and each new commit pushed to it — inline comments, a summary, and a
        merge-blocking status check, no button click needed. Mention{' '}
        <code className="rounded bg-ink px-1 py-0.5 font-mono text-[11px]">@auditbench</code> in a comment any time for
        a direct reply.
      </p>

      {error && (
        <div className="mb-3 rounded-lg border border-critical/40 bg-critical/10 px-3 py-2 text-xs text-[#F3B7BF]">
          {error}
        </div>
      )}

      <div className="mb-2 flex flex-wrap items-center gap-2">
        <select
          value={provider}
          onChange={(e) => setProvider(e.target.value as WebhookProvider)}
          className="rounded-md border border-ink-line bg-ink px-2 py-1.5 text-xs text-white outline-none"
        >
          <option value="github">GitHub</option>
          <option value="gitlab">GitLab</option>
          <option value="bitbucket">Bitbucket</option>
        </select>
        <input
          value={repoIdentifier}
          onChange={(e) => setRepoIdentifier(e.target.value)}
          placeholder={
            provider === 'gitlab' ? 'GitLab project ID' : provider === 'bitbucket' ? 'workspace/repo' : 'owner/repo'
          }
          className="min-w-0 flex-1 rounded-md border border-ink-line bg-ink px-2.5 py-1.5 text-xs text-white outline-none placeholder:text-muted-on-ink/60"
        />
        <button
          onClick={handleCreate}
          disabled={creating || !repoIdentifier.trim()}
          className="cursor-pointer rounded-md bg-cobalt px-3 py-1.5 text-xs font-bold text-white disabled:cursor-wait disabled:opacity-70"
        >
          {creating ? 'Adding…' : 'Add'}
        </button>
      </div>
      <label className="mb-3 flex items-center gap-2 text-xs text-muted-on-ink">
        <input
          type="checkbox"
          checked={autoReview}
          onChange={(e) => setAutoReview(e.target.checked)}
          className="cursor-pointer"
        />
        Automatically review new PRs/MRs (skips drafts)
      </label>

      {justCreated && (
        <div className="mb-3 rounded-lg border border-cobalt/40 bg-cobalt/10 p-3 text-xs text-muted-on-ink">
          <p className="mb-2 font-semibold text-white">
            Webhook created for {justCreated.repoIdentifier} — set this up in {PROVIDER_LABEL[justCreated.provider]} now
            (the secret below is only shown here):
          </p>
          <SetupInstructions config={justCreated} />
        </div>
      )}

      {loading ? (
        <div className="text-xs text-muted-on-ink">Loading…</div>
      ) : configs.length === 0 ? (
        <div className="rounded-lg border border-ink-line bg-ink px-3 py-2.5 text-xs text-muted-on-ink">
          No webhooks configured yet.
        </div>
      ) : (
        <div className="space-y-2">
          {configs.map((c) => (
            <div key={c.id} className="rounded-lg border border-ink-line bg-ink p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="shrink-0 rounded bg-ink-line px-2 py-0.5 text-[10px] font-medium whitespace-nowrap text-muted-on-ink uppercase">
                  {c.provider}
                </span>
                <span className="min-w-0 flex-1 truncate font-mono text-xs text-white">{c.repoIdentifier}</span>
                <button
                  onClick={() => handleDelete(c.id)}
                  className="shrink-0 cursor-pointer text-xs font-medium whitespace-nowrap text-critical hover:underline"
                >
                  Remove
                </button>
              </div>
              <label className="mt-2 flex items-center gap-2 text-xs text-muted-on-ink">
                <input
                  type="checkbox"
                  checked={c.autoReview}
                  disabled={togglingId === c.id}
                  onChange={() => handleToggleAutoReview(c)}
                  className="cursor-pointer disabled:cursor-wait"
                />
                Auto-review new PRs/MRs
              </label>
              {justCreated?.id !== c.id && (
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs text-muted-on-ink hover:text-white">
                    Setup instructions
                  </summary>
                  <div className="mt-2">
                    <SetupInstructions config={c} />
                  </div>
                </details>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SetupInstructions({ config }: { config: WebhookConfig }) {
  const url = `${API_URL}/webhooks/${config.provider}`;
  return (
    <div className="space-y-2 text-xs">
      <Row label="Payload URL" value={url} />
      <Row label="Secret" value={config.secret} />
      <p className="text-muted-on-ink">
        {config.provider === 'github' ? (
          <>
            In your repo → Settings → Webhooks → Add webhook. Content type{' '}
            <code className="rounded bg-ink-line px-1 py-0.5 font-mono">application/json</code>, paste the secret above,
            choose &ldquo;Let me select individual events&rdquo; and tick <strong>Issue comments</strong>,{' '}
            <strong>Pull request review comments</strong>
            {config.autoReview && (
              <>
                {' '}
                and <strong>Pull requests</strong>
              </>
            )}
            . Review comments let Audit Bench Ai recheck the code and answer when someone replies to one of its inline
            comments.
          </>
        ) : config.provider === 'bitbucket' ? (
          <>
            In your repository → Repository settings → Webhooks → Add webhook. Paste the URL above, set the secret to
            the one above, and under Triggers choose <strong>Pull Request: Created</strong>, <strong>Updated</strong>,{' '}
            <strong>Merged</strong> and <strong>Declined</strong>. New and updated pull requests are then reviewed
            automatically, and Code Review shows when each one is merged or declined.
          </>
        ) : (
          <>
            In your project → Settings → Webhooks. Paste the URL and secret token above, and enable{' '}
            <strong>Comments</strong>
            {config.autoReview && (
              <>
                {' '}
                and <strong>Merge request events</strong>
              </>
            )}
            .
          </>
        )}
      </p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-20 shrink-0 text-muted-on-ink">{label}</span>
      <code className="min-w-0 flex-1 truncate rounded-md border border-ink-line bg-ink px-2 py-1 font-mono text-[11px] text-white">
        {value}
      </code>
      <CopyButton value={value} />
    </div>
  );
}

export function IntegrationsPanel() {
  return (
    <div className="space-y-4">
      <BadgeSection />
      <WebhookSection />
      <ApiKeySection />
    </div>
  );
}
