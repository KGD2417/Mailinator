import { Link } from 'react-router-dom';
import { AlertTriangle, ExternalLink } from 'lucide-react';
import type { BrevoStatus } from '@/lib/types';

/**
 * Turns a failed Brevo check into the specific thing to go fix. The IP case is
 * the common one on home connections, where the address rotates.
 */
export function SetupBanner({ status }: { status?: BrevoStatus | null }) {
  if (!status || status.connected) return null;

  const isIpBlock = /IP address/i.test(status.error ?? '');
  const noKey = !status.configured;

  return (
    <div className="flex items-start gap-3 rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-3">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
      <div className="min-w-0 flex-1 text-[13px] leading-relaxed">
        {noKey ? (
          <>
            <strong className="text-amber-900">No Brevo API key.</strong>{' '}
            <span className="text-amber-800">
              Add <code className="rounded bg-amber-900/10 px-1">BREVO_API_KEY</code> to the{' '}
              <code className="rounded bg-amber-900/10 px-1">.env</code> file at the project root, then restart{' '}
              <code className="rounded bg-amber-900/10 px-1">npm run dev</code>.
            </span>
          </>
        ) : isIpBlock ? (
          <>
            <strong className="text-amber-900">Brevo is blocking this computer&apos;s IP address.</strong>{' '}
            <span className="text-amber-800">
              Your key is valid — Brevo just does not recognise the network you are on. Home connections
              rotate their IP, so allow-listing one address will keep breaking. Turn the restriction off
              instead.
            </span>
            <a
              href="https://app.brevo.com/security/authorised_ips"
              target="_blank"
              rel="noreferrer"
              className="mt-1.5 inline-flex items-center gap-1 font-medium text-amber-900 underline"
            >
              Open Brevo IP settings <ExternalLink className="size-3" />
            </a>
          </>
        ) : (
          <>
            <strong className="text-amber-900">Brevo is not reachable.</strong>{' '}
            <span className="text-amber-800">{status.error}</span>
          </>
        )}
        <div className="mt-1.5">
          <Link to="/settings" className="text-[12px] font-medium text-amber-900 underline">
            Check connection in Settings
          </Link>
        </div>
      </div>
    </div>
  );
}
