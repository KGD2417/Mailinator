import { Link } from 'react-router-dom';
import { Copy, PenSquare, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api, useApi } from '@/lib/api';
import type { Campaign } from '@/lib/types';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge, statusTone } from '@/components/ui/badge';
import { Table, Td, Th, Tr } from '@/components/ui/table';
import { EmptyState, TableSkeleton } from '@/components/ui/misc';
import { formatDateTime, formatNumber } from '@/lib/utils';

export default function Campaigns() {
  const { data, loading, refetch } = useApi<Campaign[]>('/campaigns');

  const duplicate = async (c: Campaign) => {
    await api.post(`/campaigns/${c.id}/duplicate`);
    toast.success('Campaign duplicated');
    void refetch();
  };

  const remove = async (c: Campaign) => {
    if (!confirm(`Delete "${c.name}" and its send history?`)) return;
    try {
      await api.del(`/campaigns/${c.id}`);
      toast.success('Campaign deleted');
      void refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete');
    }
  };

  return (
    <>
      <PageHeader
        title="Campaigns"
        description="Every send, with its results kept locally."
        actions={<Link to="/compose"><Button variant="brand"><PenSquare /> New campaign</Button></Link>}
      />

      <div className="p-7">
        <Card className="overflow-hidden">
          {loading ? (
            <TableSkeleton rows={6} cols={6} />
          ) : data?.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>Campaign</Th>
                  <Th>Recipients</Th>
                  <Th>Sent</Th>
                  <Th>Failed</Th>
                  <Th>Status</Th>
                  <Th>Created</Th>
                  <Th>Sent at</Th>
                  <Th className="w-24" />
                </tr>
              </thead>
              <tbody>
                {data.map((c) => (
                  <Tr key={c.id}>
                    <Td>
                      <Link to={`/campaigns/${c.id}`} className="block max-w-[280px]">
                        <span className="block truncate font-medium text-ink hover:underline">{c.name}</span>
                        <span className="block truncate text-[12px] text-muted">{c.subject || 'No subject'}</span>
                      </Link>
                    </Td>
                    <Td className="tabular-nums">{formatNumber(c.recipientCount)}</Td>
                    <Td className="tabular-nums text-emerald-700">{formatNumber(c.sentCount)}</Td>
                    <Td className="tabular-nums text-red-600">{c.failedCount ? formatNumber(c.failedCount) : '—'}</Td>
                    <Td><Badge tone={statusTone(c.status)}>{c.status}</Badge></Td>
                    <Td className="whitespace-nowrap text-muted">{formatDateTime(c.createdAt)}</Td>
                    <Td className="whitespace-nowrap text-muted">{formatDateTime(c.sentAt)}</Td>
                    <Td>
                      <div className="flex justify-end gap-0.5">
                        {c.status === 'DRAFT' && (
                          <Link to={`/compose?campaign=${c.id}`}>
                            <Button variant="ghost" size="icon" aria-label="Edit"><PenSquare /></Button>
                          </Link>
                        )}
                        <Button variant="ghost" size="icon" aria-label="Duplicate" onClick={() => void duplicate(c)}><Copy /></Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Delete"
                          className="hover:text-red-600"
                          disabled={c.status === 'SENDING'}
                          onClick={() => void remove(c)}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <EmptyState
              icon={<Send />}
              title="No campaigns yet"
              description="Compose an email, pick a list, and your first campaign lands here."
              action={<Link to="/compose"><Button variant="brand" size="sm"><PenSquare /> New campaign</Button></Link>}
            />
          )}
        </Card>
      </div>
    </>
  );
}
