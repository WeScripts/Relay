import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Trash2 } from 'lucide-react';
import type { FeedPost } from '../../types';
import { Button, Drawer } from '../../components/ui';

/** Slide-over JSON inspector drawer for viewing raw post payloads, copying, or deleting. */
export function PostInspectorDrawer({
  post,
  onClose,
  onDelete,
}: {
  post: FeedPost | null;
  onClose: () => void;
  onDelete: (id: string) => Promise<void>;
}) {
  const [copied, setCopied] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  if (!post) return null;

  const json = JSON.stringify(post, null, 2);

  async function copyJson() {
    try {
      await navigator.clipboard.writeText(json);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <Drawer open={Boolean(post)} onClose={onClose} title={`Inspect Step #${post.step} · ${post.agent}`}>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <Button onClick={copyJson}>
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied JSON' : 'Copy JSON'}
          </Button>
          <Button
            variant="danger"
            disabled={deleting}
            onClick={async () => {
              try {
                setDeleting(true);
                await onDelete(post.id);
                onClose();
              } catch {
                /* handled by parent */
              } finally {
                setDeleting(false);
              }
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete Post
          </Button>
        </div>

        <pre className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
          {json}
        </pre>
      </div>
    </Drawer>
  );
}
