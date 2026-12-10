import { useState, type FormEvent } from 'react';
import { KeyRound } from 'lucide-react';
import { Button, Modal } from '../../components/ui';
import { getStoredApiToken, setStoredApiToken } from '../../lib/feedClient';

/** Modal prompting for a Bearer token when the Relay server enforces `RELAY_API_KEY`. */
export function ApiTokenModal({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [token, setToken] = useState(() => getStoredApiToken());

  function handleSave(e: FormEvent) {
    e.preventDefault();
    setStoredApiToken(token);
    onSaved();
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title="Relay API Bearer Token">
      <form onSubmit={handleSave} className="space-y-3">
        <p className="text-xs text-slate-600 dark:text-slate-300">
          This Relay server requires <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">RELAY_API_KEY</code>.
          Enter your Bearer token below to authenticate requests from this browser.
        </p>
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-slate-400" />
          <input
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Bearer token..."
            className="h-9 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">
            Save & Reconnect
          </Button>
        </div>
      </form>
    </Modal>
  );
}
