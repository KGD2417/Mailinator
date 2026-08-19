import { useMemo, useState } from 'react';
import Papa from 'papaparse';
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, FileUp, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { api, useApi } from '@/lib/api';
import type { List, Tag } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Select } from '@/components/ui/input';
import { ChipSelect } from '@/components/ui/chip-select';
import { Badge } from '@/components/ui/badge';
import { Table, Td, Th, Tr } from '@/components/ui/table';
import { cn, formatNumber } from '@/lib/utils';

/** Attributes we can map a CSV column onto. Anything else is kept as a custom attribute. */
const TARGETS = [
  'EMAIL', 'FIRSTNAME', 'LASTNAME', 'COMPANY', 'INDUSTRY',
  'PHONE', 'WEBSITE', 'CITY', 'COUNTRY',
] as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Best-effort header guess so most CSVs need no manual mapping at all. */
function guessTarget(header: string): string {
  const k = header.toLowerCase().replace(/[^a-z]/g, '');
  const rules: [RegExp, string][] = [
    [/^(email|emailaddress|mail|workemail)$/, 'EMAIL'],
    [/^(firstname|fname|givenname|first)$/, 'FIRSTNAME'],
    [/^(lastname|lname|surname|familyname|last)$/, 'LASTNAME'],
    [/^(company|organisation|organization|business|companyname|account)$/, 'COMPANY'],
    [/^(industry|sector|vertical|category)$/, 'INDUSTRY'],
    [/^(phone|mobile|phonenumber|contactnumber|tel)$/, 'PHONE'],
    [/^(website|url|site|web|domain)$/, 'WEBSITE'],
    [/^(city|town|location)$/, 'CITY'],
    [/^(country|nation)$/, 'COUNTRY'],
    [/^(name|fullname|contactname)$/, 'FIRSTNAME'],
  ];
  return rules.find(([re]) => re.test(k))?.[1] ?? '';
}

type Row = Record<string, string>;
type ImportResult = {
  total: number; created: number; updated: number; skipped: number;
  duplicateInFile: number; invalid: { row: number; email: string; reason: string }[];
};

const STEPS = ['Upload', 'Preview', 'Map columns', 'Validate', 'Import'];

export function ImportWizard({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [listIds, setListIds] = useState<string[]>([]);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);

  const { data: lists } = useApi<List[]>(open ? '/lists' : null);
  const { data: tags } = useApi<Tag[]>(open ? '/tags' : null);

  const reset = () => {
    setStep(0); setFileName(''); setHeaders([]); setRows([]);
    setMapping({}); setListIds([]); setTagIds([]); setResult(null);
  };

  const close = () => {
    onClose();
    setTimeout(reset, 200);
  };

  const onFile = (file: File) => {
    setFileName(file.name);
    Papa.parse<Row>(file, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (h) => h.trim(),
      complete: (res) => {
        const cols = (res.meta.fields ?? []).filter(Boolean);
        if (!cols.length) return toast.error('That file has no readable header row');
        setHeaders(cols);
        setRows(res.data as Row[]);
        setMapping(Object.fromEntries(cols.map((c) => [c, guessTarget(c)])));
        setStep(1);
      },
      error: () => toast.error('Could not read that CSV file'),
    });
  };

  // Apply the mapping, then classify every row exactly as the backend will.
  const mapped = useMemo(() => {
    const emailCol = Object.entries(mapping).find(([, t]) => t === 'EMAIL')?.[0];
    const out: Row[] = [];
    const valid: Row[] = [];
    const invalid: { index: number; email: string; reason: string }[] = [];
    const duplicates: string[] = [];
    const seen = new Set<string>();

    rows.forEach((row, i) => {
      const target: Row = {};
      for (const [col, attr] of Object.entries(mapping)) {
        const key = attr || col.toUpperCase().replace(/[^A-Z0-9_]/g, '_');
        const value = (row[col] ?? '').trim();
        if (value) target[key] = value;
      }
      out.push(target);
      const email = (emailCol ? row[emailCol] ?? '' : '').trim().toLowerCase();
      if (!email) invalid.push({ index: i + 1, email: '', reason: 'missing email' });
      else if (!EMAIL_RE.test(email)) invalid.push({ index: i + 1, email, reason: 'invalid email address' });
      else if (seen.has(email)) duplicates.push(email);
      else {
        seen.add(email);
        valid.push(target);
      }
    });
    return { all: out, valid, invalid, duplicates, hasEmailColumn: Boolean(emailCol) };
  }, [rows, mapping]);

  const runImport = async () => {
    setImporting(true);
    try {
      const res = await api.post<ImportResult>('/contacts/import', {
        rows: mapped.valid,
        listIds,
        tagIds,
        updateExisting: true,
      });
      setResult(res);
      setStep(4);
      onDone();
      toast.success(`Imported ${formatNumber(res.created)} new, updated ${formatNumber(res.updated)}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  const canAdvance =
    (step === 1 && rows.length > 0) ||
    (step === 2 && mapped.hasEmailColumn) ||
    (step === 3 && mapped.valid.length > 0);

  return (
    <Dialog
      open={open}
      onClose={close}
      size="xl"
      title="Import contacts from CSV"
      description={fileName || 'Upload a file to begin'}
      footer={
        step === 4 ? (
          <Button variant="brand" onClick={close}>Done</Button>
        ) : (
          <>
            {step > 0 && (
              <Button variant="ghost" onClick={() => setStep(step - 1)}>
                <ArrowLeft /> Back
              </Button>
            )}
            <Button variant="ghost" onClick={close}>Cancel</Button>
            {step > 0 && step < 3 && (
              <Button variant="brand" disabled={!canAdvance} onClick={() => setStep(step + 1)}>
                Continue <ArrowRight />
              </Button>
            )}
            {step === 3 && (
              <Button variant="brand" loading={importing} disabled={!canAdvance} onClick={runImport}>
                <Upload /> Import {formatNumber(mapped.valid.length)} contacts
              </Button>
            )}
          </>
        )
      }
    >
      <ol className="mb-5 flex items-center gap-1.5 text-[12px]">
        {STEPS.map((s, i) => (
          <li key={s} className="flex items-center gap-1.5">
            <span
              className={cn(
                'flex items-center gap-1.5 rounded-md px-2 py-1 font-medium transition',
                i === step ? 'bg-ink text-white' : i < step ? 'text-emerald-700' : 'text-muted',
              )}
            >
              {i < step ? <CheckCircle2 className="size-3.5" /> : <span className="tabular-nums">{i + 1}</span>}
              {s}
            </span>
            {i < STEPS.length - 1 && <span className="text-line">›</span>}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-line px-6 py-14 text-center transition hover:border-brand hover:bg-brand-soft/40">
          <FileUp className="mb-3 size-7 text-muted" />
          <span className="text-sm font-medium text-ink">Choose a CSV file</span>
          <span className="mt-1 text-[13px] text-muted">
            A header row is required. An email column is required.
          </span>
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
          />
        </label>
      )}

      {step === 1 && (
        <>
          <p className="mb-3 text-[13px] text-muted">
            Found <strong className="text-ink">{formatNumber(rows.length)}</strong> rows and{' '}
            <strong className="text-ink">{headers.length}</strong> columns. First 8 rows:
          </p>
          <div className="rounded-lg border border-line">
            <Table>
              <thead>
                <tr>{headers.map((h) => <Th key={h}>{h}</Th>)}</tr>
              </thead>
              <tbody>
                {rows.slice(0, 8).map((r, i) => (
                  <Tr key={i}>
                    {headers.map((h) => (
                      <Td key={h} className="max-w-[180px] truncate text-[13px]">{r[h]}</Td>
                    ))}
                  </Tr>
                ))}
              </tbody>
            </Table>
          </div>
        </>
      )}

      {step === 2 && (
        <div className="space-y-3">
          <p className="text-[13px] text-muted">
            Unmapped columns are kept as custom attributes and stay usable in personalization.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {headers.map((h) => (
              <div key={h} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2">
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink" title={h}>{h}</span>
                <span className="text-muted">→</span>
                <Select
                  className="h-8 w-40"
                  value={mapping[h] ?? ''}
                  onChange={(e) => setMapping({ ...mapping, [h]: e.target.value })}
                >
                  <option value="">Custom attribute</option>
                  {TARGETS.map((t) => <option key={t} value={t}>{t}</option>)}
                </Select>
              </div>
            ))}
          </div>
          {!mapped.hasEmailColumn && (
            <div className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              Map one column to EMAIL before continuing.
            </div>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <Summary tone="green" label="Valid" value={mapped.valid.length} />
            <Summary tone="red" label="Invalid" value={mapped.invalid.length} />
            <Summary tone="amber" label="Duplicate in file" value={mapped.duplicates.length} />
          </div>

          {mapped.invalid.length > 0 && (
            <div className="rounded-lg border border-line">
              <div className="border-b border-line px-3 py-2 text-[12px] font-semibold text-ink">
                Rejected rows — these are never imported
              </div>
              <div className="max-h-44 overflow-y-auto">
                <Table>
                  <tbody>
                    {mapped.invalid.slice(0, 100).map((r) => (
                      <Tr key={r.index}>
                        <Td className="w-14 text-muted tabular-nums">#{r.index}</Td>
                        <Td className="font-mono text-[12px]">{r.email || <em className="text-muted">empty</em>}</Td>
                        <Td className="text-[12px] text-red-600">{r.reason}</Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            </div>
          )}

          <div className="space-y-3">
            <Field label="Add these contacts to lists" hint="Optional, but it is how you target them in a campaign later.">
              <ChipSelect
                options={(lists ?? []).map((l) => ({ id: l.id, label: l.name }))}
                value={listIds}
                onChange={setListIds}
                empty="No lists yet — create one on the Lists page first."
              />
            </Field>
            <Field label="Apply tags" hint="Optional.">
              <ChipSelect
                options={(tags ?? []).map((t) => ({ id: t.id, label: t.name }))}
                value={tagIds}
                onChange={setTagIds}
                empty="No tags yet."
              />
            </Field>
          </div>
        </div>
      )}

      {step === 4 && result && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-[13px] text-emerald-800">
            <CheckCircle2 className="size-4 shrink-0" />
            Import finished.
          </div>
          <div className="grid grid-cols-4 gap-3">
            <Summary tone="green" label="Created" value={result.created} />
            <Summary tone="blue" label="Updated" value={result.updated} />
            <Summary tone="amber" label="Duplicates" value={result.duplicateInFile} />
            <Summary tone="red" label="Rejected" value={result.invalid.length} />
          </div>
        </div>
      )}
    </Dialog>
  );
}

const Summary = ({ label, value, tone }: { label: string; value: number; tone: 'green' | 'red' | 'amber' | 'blue' }) => (
  <div className="rounded-lg border border-line px-3 py-2.5">
    <Badge tone={tone}>{label}</Badge>
    <div className="mt-1.5 text-xl font-semibold tabular-nums text-ink">{formatNumber(value)}</div>
  </div>
);
