/**
 * The visual editor's document model. Blocks serialize to table-based email
 * HTML — deliberately boring markup, because email clients are.
 */
export type Block =
  | { id: string; type: 'heading'; text: string }
  | { id: string; type: 'paragraph'; text: string }
  | { id: string; type: 'image'; src: string; alt: string; href: string }
  | { id: string; type: 'button'; text: string; href: string }
  | { id: string; type: 'divider' }
  | { id: string; type: 'link'; text: string; href: string }
  | { id: string; type: 'columns'; left: string; right: string }
  | { id: string; type: 'social'; links: { label: string; href: string }[] }
  | { id: string; type: 'footer'; text: string };

export type BlockType = Block['type'];

export const BLOCK_LABELS: Record<BlockType, string> = {
  heading: 'Heading',
  paragraph: 'Paragraph',
  image: 'Image',
  button: 'Button',
  divider: 'Divider',
  link: 'Link',
  columns: 'Columns',
  social: 'Social links',
  footer: 'Footer',
};

const uid = () => Math.random().toString(36).slice(2, 10);

export function newBlock(type: BlockType): Block {
  const id = uid();
  switch (type) {
    case 'heading':
      return { id, type, text: 'Hi {{FIRSTNAME | default: "there"}},' };
    case 'paragraph':
      return {
        id,
        type,
        text: 'We noticed that {{COMPANY | default: "your business"}} is growing in the {{INDUSTRY | default: "local"}} space.',
      };
    case 'image':
      return { id, type, src: 'https://trisparc.co/logo.png', alt: 'TriSparc', href: 'https://trisparc.co' };
    case 'button':
      return { id, type, text: 'Book a call', href: 'https://trisparc.co' };
    case 'divider':
      return { id, type };
    case 'link':
      return { id, type, text: 'See our recent work', href: 'https://trisparc.co/work' };
    case 'columns':
      return { id, type, left: 'Modern websites built to convert.', right: 'Mobile apps your customers will keep.' };
    case 'social':
      return {
        id,
        type,
        links: [
          { label: 'Website', href: 'https://trisparc.co' },
          { label: 'LinkedIn', href: 'https://linkedin.com/company/trisparc' },
        ],
      };
    case 'footer':
      return { id, type, text: 'TriSparc Digital Solutions — websites and mobile apps for growing businesses.' };
  }
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Escape everything except our {{VARIABLE}} tokens, then honour line breaks. */
const text = (s: string) => esc(s).replace(/\n/g, '<br>');

export function blocksToHtml(blocks: Block[]): string {
  return blocks.map(render).filter(Boolean).join('\n');
}

function render(b: Block): string {
  switch (b.type) {
    case 'heading':
      return `<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;font-weight:600;color:#111827">${text(b.text)}</h1>`;
    case 'paragraph':
      return `<p style="margin:0 0 16px;font-size:15px;line-height:1.65;color:#374151">${text(b.text)}</p>`;
    case 'image': {
      const img = `<img src="${esc(b.src)}" alt="${esc(b.alt)}" width="536" style="display:block;width:100%;max-width:536px;height:auto;border:0;border-radius:8px">`;
      return `<div style="margin:0 0 20px">${b.href ? `<a href="${esc(b.href)}">${img}</a>` : img}</div>`;
    }
    case 'button':
      return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px"><tr><td style="background:#111827;border-radius:8px"><a href="${esc(
        b.href,
      )}" style="display:inline-block;padding:12px 22px;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px">${text(b.text)}</a></td></tr></table>`;
    case 'divider':
      return `<hr style="border:0;border-top:1px solid #e5e7eb;margin:24px 0">`;
    case 'link':
      return `<p style="margin:0 0 16px;font-size:15px;line-height:1.65"><a href="${esc(b.href)}" style="color:#4f46e5;text-decoration:underline">${text(b.text)}</a></p>`;
    case 'columns':
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px"><tr>
  <td width="50%" valign="top" style="padding-right:12px;font-size:14px;line-height:1.6;color:#374151">${text(b.left)}</td>
  <td width="50%" valign="top" style="padding-left:12px;font-size:14px;line-height:1.6;color:#374151">${text(b.right)}</td>
</tr></table>`;
    case 'social':
      return `<p style="margin:0 0 16px;font-size:13px">${b.links
        .filter((l) => l.label.trim())
        .map((l) => `<a href="${esc(l.href)}" style="color:#4f46e5;text-decoration:none;margin-right:14px">${text(l.label)}</a>`)
        .join('')}</p>`;
    case 'footer':
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:28px;border-top:1px solid #e5e7eb"><tr><td style="padding:18px 0;font-size:12px;line-height:1.6;color:#6b7280;text-align:center">
  ${text(b.text)}<br>
  <a href="{{UNSUBSCRIBE_URL}}" style="color:#6b7280;text-decoration:underline">Unsubscribe</a>
</td></tr></table>`;
  }
}

export const STARTER_BLOCKS = (): Block[] => [
  newBlock('heading'),
  newBlock('paragraph'),
  newBlock('button'),
  newBlock('footer'),
];
