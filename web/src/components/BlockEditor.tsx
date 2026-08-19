import { ChevronDown, ChevronUp, GripVertical, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { BLOCK_LABELS, newBlock, type Block, type BlockType } from '@/components/blocks';
import { cn } from '@/lib/utils';

export function BlockEditor({ blocks, onChange }: { blocks: Block[]; onChange: (b: Block[]) => void }) {
  const [adding, setAdding] = useState(false);

  const update = (id: string, patch: Partial<Block>) =>
    onChange(blocks.map((b) => (b.id === id ? ({ ...b, ...patch } as Block) : b)));
  const remove = (id: string) => onChange(blocks.filter((b) => b.id !== id));
  const move = (i: number, delta: number) => {
    const next = [...blocks];
    const j = i + delta;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  return (
    <div className="space-y-2">
      {blocks.map((block, i) => (
        <div key={block.id} className="group rounded-lg border border-line bg-surface transition hover:border-ink/15">
          <div className="flex items-center gap-1 border-b border-line/70 px-2 py-1.5">
            <GripVertical className="size-3.5 text-muted/50" />
            <span className="flex-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
              {BLOCK_LABELS[block.type]}
            </span>
            <Button variant="ghost" size="icon" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">
              <ChevronUp />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => move(i, 1)}
              disabled={i === blocks.length - 1}
              aria-label="Move down"
            >
              <ChevronDown />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => remove(block.id)}
              aria-label="Delete block"
              className="hover:text-red-600"
            >
              <Trash2 />
            </Button>
          </div>
          <div className="space-y-2 p-3">
            <BlockFields block={block} update={update} />
          </div>
        </div>
      ))}

      {adding ? (
        <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-dashed border-line p-2">
          {(Object.keys(BLOCK_LABELS) as BlockType[]).map((type) => (
            <button
              key={type}
              onClick={() => {
                onChange([...blocks, newBlock(type)]);
                setAdding(false);
              }}
              className="focus-ring rounded-md px-2 py-1.5 text-[12px] font-medium text-muted transition hover:bg-ink/[0.04] hover:text-ink"
            >
              {BLOCK_LABELS[type]}
            </button>
          ))}
        </div>
      ) : (
        <Button variant="outline" size="sm" className="w-full border-dashed" onClick={() => setAdding(true)}>
          <Plus /> Add block
        </Button>
      )}
    </div>
  );
}

function BlockFields({
  block,
  update,
}: {
  block: Block;
  update: (id: string, patch: Partial<Block>) => void;
}) {
  const set = (patch: Partial<Block>) => update(block.id, patch);

  switch (block.type) {
    case 'heading':
      return <Input value={block.text} onChange={(e) => set({ text: e.target.value } as Partial<Block>)} placeholder="Heading text" />;
    case 'paragraph':
      return (
        <Textarea
          rows={3}
          value={block.text}
          onChange={(e) => set({ text: e.target.value } as Partial<Block>)}
          placeholder="Body text — {{FIRSTNAME}} works here"
        />
      );
    case 'image':
      return (
        <>
          <Input value={block.src} onChange={(e) => set({ src: e.target.value } as Partial<Block>)} placeholder="Image URL" />
          <div className="grid grid-cols-2 gap-2">
            <Input value={block.alt} onChange={(e) => set({ alt: e.target.value } as Partial<Block>)} placeholder="Alt text" />
            <Input value={block.href} onChange={(e) => set({ href: e.target.value } as Partial<Block>)} placeholder="Links to (optional)" />
          </div>
        </>
      );
    case 'button':
    case 'link':
      return (
        <div className="grid grid-cols-2 gap-2">
          <Input value={block.text} onChange={(e) => set({ text: e.target.value } as Partial<Block>)} placeholder="Label" />
          <Input value={block.href} onChange={(e) => set({ href: e.target.value } as Partial<Block>)} placeholder="https://…" />
        </div>
      );
    case 'divider':
      return <p className="text-[12px] text-muted">A horizontal rule. No settings.</p>;
    case 'columns':
      return (
        <div className="grid grid-cols-2 gap-2">
          <Textarea rows={3} value={block.left} onChange={(e) => set({ left: e.target.value } as Partial<Block>)} placeholder="Left column" />
          <Textarea rows={3} value={block.right} onChange={(e) => set({ right: e.target.value } as Partial<Block>)} placeholder="Right column" />
        </div>
      );
    case 'social':
      return (
        <div className="space-y-1.5">
          {block.links.map((l, i) => (
            <div key={i} className="grid grid-cols-[1fr_2fr_auto] gap-2">
              <Input
                value={l.label}
                onChange={(e) =>
                  set({ links: block.links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) } as Partial<Block>)
                }
                placeholder="Label"
              />
              <Input
                value={l.href}
                onChange={(e) =>
                  set({ links: block.links.map((x, j) => (j === i ? { ...x, href: e.target.value } : x)) } as Partial<Block>)
                }
                placeholder="https://…"
              />
              <Button
                variant="ghost"
                size="icon"
                aria-label="Remove link"
                onClick={() => set({ links: block.links.filter((_, j) => j !== i) } as Partial<Block>)}
              >
                <Trash2 />
              </Button>
            </div>
          ))}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => set({ links: [...block.links, { label: '', href: '' }] } as Partial<Block>)}
          >
            <Plus /> Add link
          </Button>
        </div>
      );
    case 'footer':
      return (
        <>
          <Textarea rows={2} value={block.text} onChange={(e) => set({ text: e.target.value } as Partial<Block>)} />
          <p className={cn('text-[12px] text-muted')}>
            An unsubscribe link is added automatically below this text.
          </p>
        </>
      );
  }
}
