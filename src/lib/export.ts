import type { FeedPost } from '../types';

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildJsonExport(posts: FeedPost[]): string {
  return JSON.stringify(posts, null, 2);
}

/** Builds newline-delimited JSON (NDJSON / JSONL) for streaming pipelines and CLI tools. */
export function buildNdjsonExport(posts: FeedPost[]): string {
  return posts.map((p) => JSON.stringify(p)).join('\n');
}

export function buildCsvExport(posts: FeedPost[]): string {
  const headers = [
    'id',
    'created_at',
    'agent',
    'channel',
    'task_id',
    'role',
    'step',
    'phase',
    'status',
    'milestone',
    'pinned',
    'text',
  ];
  const rows = posts.map((p) =>
    [
      p.id,
      p.created_at,
      p.agent,
      p.channel,
      p.task_id,
      p.role,
      p.step,
      p.phase,
      p.status,
      p.milestone,
      Boolean(p.pinned),
      p.text,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

export function buildMarkdownExport(posts: FeedPost[], title = 'Relay Step Journal Export'): string {
  const lines: string[] = [
    `# ${title}`,
    '',
    `Generated: ${new Date().toISOString()}`,
    `Total entries: ${posts.length}`,
    '',
  ];

  const byChannel = new Map<string, FeedPost[]>();
  for (const post of posts) {
    const ch = post.channel || 'general';
    const list = byChannel.get(ch) || [];
    list.push(post);
    byChannel.set(ch, list);
  }

  for (const [channel, channelPosts] of byChannel.entries()) {
    lines.push(`## #${channel} (${channelPosts.length})`, '');
    const ordered = [...channelPosts].sort(
      (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)
    );
    for (const p of ordered) {
      const badge = p.milestone ? ' [MILESTONE]' : '';
      lines.push(
        `- **${p.agent}** (\`${p.role}\` · step ${p.step} · \`${p.status}\`${badge}) — _${p.created_at}_`,
        `  ${p.text.replace(/\n/g, '\n  ')}`,
        ''
      );
    }
  }

  return lines.join('\n');
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export interface ZipEntryInput {
  name: string;
  content: string;
}

export function buildZipArchive(entries: ZipEntryInput[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const dataBytes = encoder.encode(entry.content);
    const crc = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalSize = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalSize);
  let cursor = 0;
  for (const part of localParts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  out.set(eocd, cursor);
  return out;
}

export function buildRelayZipBundle(posts: FeedPost[], label = 'relay-export'): Uint8Array {
  const entries: ZipEntryInput[] = [
    { name: 'relay-summary.md', content: buildMarkdownExport(posts, `Relay Export (${label})`) },
    { name: 'posts.json', content: buildJsonExport(posts) },
    { name: 'posts.csv', content: buildCsvExport(posts) },
  ];

  const byChannel = new Map<string, FeedPost[]>();
  for (const p of posts) {
    const ch = p.channel || 'general';
    const list = byChannel.get(ch) || [];
    list.push(p);
    byChannel.set(ch, list);
  }

  for (const [ch, chPosts] of byChannel.entries()) {
    entries.push({
      name: `channels/${ch}.md`,
      content: buildMarkdownExport(chPosts, `#${ch}`),
    });
  }

  return buildZipArchive(entries);
}

export function triggerDownload(filename: string, data: string | Uint8Array, mime: string) {
  const blobPart: BlobPart =
    typeof data === 'string' ? data : new Uint8Array(data).buffer;
  const blob = new Blob([blobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
