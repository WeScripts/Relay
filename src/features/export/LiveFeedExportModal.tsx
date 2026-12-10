import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, FileCode, FileSpreadsheet, FileText, Radio } from 'lucide-react';
import { Button, Modal } from '../../components/ui';
import type { FeedPost } from '../../types';
import {
  buildCsvExport,
  buildJsonExport,
  buildMarkdownExport,
  buildNdjsonExport,
  buildRelayZipBundle,
  triggerDownload,
} from '../../lib/export';

interface LiveFeedExportModalProps {
  open: boolean;
  onClose: () => void;
  targetPosts: FeedPost[];
  selectedCount: number;
  selectedAgents: string[];
  selectedChannels: string[];
}

/**
 * Modal for exporting the Relay feed in multiple formats (JSON, NDJSON, CSV,
 * Markdown, ZIP) and copying live REST/SSE feed URLs for external consumers.
 */
export function LiveFeedExportModal({
  open,
  onClose,
  targetPosts,
  selectedCount,
  selectedAgents,
  selectedChannels,
}: LiveFeedExportModalProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3045';
  const params = new URLSearchParams();
  if (selectedAgents.length === 1) params.set('agent', selectedAgents[0]);
  if (selectedChannels.length === 1) params.set('channel', selectedChannels[0]);
  const query = params.toString();

  const liveJsonUrl = `${origin}/api/posts${query ? `?${query}` : ''}`;
  const liveSseUrl = `${origin}/api/stream`;
  const curlCommand = `curl -sN "${liveSseUrl}"`;

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Export & Live Feed Endpoints">
      <div className="space-y-5">
        {/* File Exports */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Download Snapshot ({targetPosts.length}{' '}
              {selectedCount > 0 ? 'selected' : 'matching'})
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Button
              onClick={() =>
                triggerDownload(
                  'relay-feed.json',
                  buildJsonExport(targetPosts),
                  'application/json;charset=utf-8'
                )
              }
              className="justify-start"
            >
              <FileCode className="h-3.5 w-3.5 text-indigo-500" />
              JSON (.json)
            </Button>
            <Button
              onClick={() =>
                triggerDownload(
                  'relay-feed.jsonl',
                  buildNdjsonExport(targetPosts),
                  'application/x-ndjson;charset=utf-8'
                )
              }
              className="justify-start"
            >
              <FileCode className="h-3.5 w-3.5 text-sky-500" />
              NDJSON (.jsonl)
            </Button>
            <Button
              onClick={() =>
                triggerDownload(
                  'relay-feed.csv',
                  buildCsvExport(targetPosts),
                  'text/csv;charset=utf-8'
                )
              }
              className="justify-start"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-500" />
              CSV (.csv)
            </Button>
            <Button
              onClick={() =>
                triggerDownload(
                  'relay-journal.md',
                  buildMarkdownExport(targetPosts),
                  'text/markdown;charset=utf-8'
                )
              }
              className="justify-start"
            >
              <FileText className="h-3.5 w-3.5 text-amber-500" />
              Markdown (.md)
            </Button>
            <Button
              onClick={() =>
                triggerDownload(
                  'relay-bundle.zip',
                  buildRelayZipBundle(targetPosts),
                  'application/zip'
                )
              }
              className="justify-start sm:col-span-2"
            >
              <Download className="h-3.5 w-3.5 text-violet-500" />
              Full ZIP Bundle (.zip)
            </Button>
          </div>
        </div>

        {/* Live Feed Integration */}
        <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Radio className="h-3.5 w-3.5 text-emerald-500" />
            Live Feed for External Tools
          </div>

          <div className="space-y-2.5 text-xs">
            <div>
              <div className="mb-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Live JSON Feed (GET)
              </div>
              <div className="flex items-center gap-1.5">
                <code className="min-w-0 flex-1 truncate rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                  {liveJsonUrl}
                </code>
                <Button onClick={() => void copyText('json-url', liveJsonUrl)}>
                  {copiedKey === 'json-url' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedKey === 'json-url' ? 'Copied' : 'Copy'}
                </Button>
              </div>
            </div>

            <div>
              <div className="mb-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Live SSE Stream (EventSource / real-time)
              </div>
              <div className="flex items-center gap-1.5">
                <code className="min-w-0 flex-1 truncate rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                  {liveSseUrl}
                </code>
                <Button onClick={() => void copyText('sse-url', liveSseUrl)}>
                  {copiedKey === 'sse-url' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedKey === 'sse-url' ? 'Copied' : 'Copy'}
                </Button>
              </div>
            </div>

            <div>
              <div className="mb-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Stream via CLI (curl)
              </div>
              <div className="flex items-center gap-1.5">
                <code className="min-w-0 flex-1 truncate rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                  {curlCommand}
                </code>
                <Button onClick={() => void copyText('curl', curlCommand)}>
                  {copiedKey === 'curl' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedKey === 'curl' ? 'Copied' : 'Copy'}
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-200 pt-3 dark:border-slate-800">
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </Modal>
  );
}
