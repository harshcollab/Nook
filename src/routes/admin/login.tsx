import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { staffHome, useStaff } from "@/hooks/use-staff";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export const Route = createFileRoute("/admin/login")({
  component: AdminLogin,
});

function AdminLogin() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const staff = useStaff();
  const navigate = useNavigate();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!staff.ready || busy) return;
    setError(null);
    setBusy(true);
    try {
      const res = await staff.login(username, password);
      void navigate({ to: staffHome(res.role, res.permissions), replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-bg px-6 py-10">
      <form onSubmit={(e) => void submit(e)} className="w-full max-w-sm space-y-5 peg-enter">
        <div>
          <p className="text-[0.7rem] uppercase tracking-[0.2em] text-muted">Floor</p>
          <h1 className="mt-2 font-display text-4xl font-semibold">Sign in</h1>
          <p className="mt-2 text-sm text-muted">Staff only. Customers stay on the shop floor.</p>
        </div>
        <div>
          <Label htmlFor="user">Username</Label>
          <Input
            id="user"
            className="mt-1.5"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            required
          />
        </div>
        <div>
          <Label htmlFor="pass">Password</Label>
          <Input
            id="pass"
            className="mt-1.5"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </div>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <Button type="submit" size="lg" className="w-full" disabled={busy || !staff.ready}>
          {busy ? "Signing in…" : "Enter"}
        </Button>
        <Button asChild variant="ghost" className="w-full text-muted">
          <Link to="/">Back to store</Link>
        </Button>
      </form>
    </main>
  );
}
