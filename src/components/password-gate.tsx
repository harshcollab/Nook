import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function PasswordGate({
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
  busy,
  error,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: (password: string) => void;
  onCancel: () => void;
  busy?: boolean;
  error?: string | null;
}) {
  const [password, setPassword] = useState("");

  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-ink/40 p-4 sm:place-items-center">
      <form
        className="w-full max-w-sm space-y-4 rounded-2xl bg-surface p-5 shadow-[var(--shadow-float)]"
        onSubmit={(e) => {
          e.preventDefault();
          if (!password) return;
          onConfirm(password);
        }}
      >
        <div>
          <h2 className="font-display text-2xl font-semibold">{title}</h2>
          <p className="mt-1 text-sm text-muted">{body}</p>
        </div>
        <div>
          <Label htmlFor="gate-pass">Password</Label>
          <Input
            id="gate-pass"
            className="mt-1.5"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
            autoComplete="current-password"
          />
        </div>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <div className="flex gap-2">
          <Button type="submit" className="flex-1" disabled={busy || !password}>
            {busy ? "Checking…" : confirmLabel}
          </Button>
          <Button type="button" variant="secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
