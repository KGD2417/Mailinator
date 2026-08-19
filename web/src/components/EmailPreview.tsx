import { Monitor, Smartphone } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import type { PreviewResult } from '@/lib/types';

/**
 * Renders the real HTML inside a sandboxed iframe — no scripts, no same-origin
 * access — so campaign HTML can never touch the dashboard.
 */
export function EmailPreview({ preview, loading }: { preview: PreviewResult | null; loading?: boolean }) {
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">Preview</span>
        <div className="flex rounded-lg bg-ink/[0.05] p-0.5">
          {([['desktop', Monitor], ['mobile', Smartphone]] as const).map(([key, Icon]) => (
            <button
              key={key}
              onClick={() => setDevice(key)}
              aria-label={`${key} preview`}
              className={cn(
                'focus-ring rounded-[6px] px-2.5 py-1 transition',
                device === key ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink',
              )}
            >
              <Icon className="size-3.5" />
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1 border-b border-line bg-canvas/50 px-4 py-3 text-[12px]">
        <Row label="From" value={preview?.from} />
        <Row label="Reply-To" value={preview?.replyTo ?? 'not configured'} muted={!preview?.replyTo} />
        <Row label="Subject" value={preview?.subject || '(no subject)'} strong />
        {preview?.previewText && <Row label="Preview" value={preview.previewText} muted />}
      </div>

      <div className="flex-1 overflow-auto bg-[oklch(0.94_0.004_260)] p-4">
        <div
          className={cn(
            'mx-auto h-full overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-black/5 transition-[max-width] duration-300',
            device === 'mobile' ? 'max-w-[390px]' : 'max-w-full',
          )}
        >
          {loading ? (
            <div className="flex h-full items-center justify-center text-[13px] text-muted">Rendering…</div>
          ) : (
            <iframe
              title="Email preview"
              sandbox=""
              srcDoc={preview?.html ?? '<p style="font-family:system-ui;color:#9ca3af;padding:24px">Nothing to preview yet.</p>'}
              className="h-full min-h-[420px] w-full border-0"
            />
          )}
        </div>
      </div>
    </div>
  );
}

const Row = ({ label, value, strong, muted }: { label: string; value?: string; strong?: boolean; muted?: boolean }) => (
  <div className="flex gap-2">
    <span className="w-14 shrink-0 text-muted">{label}</span>
    <span className={cn('min-w-0 flex-1 truncate', strong && 'font-medium text-ink', muted && 'text-muted')}>
      {value ?? '—'}
    </span>
  </div>
);
