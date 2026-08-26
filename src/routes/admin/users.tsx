import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { createStaffUser, deleteStaffUser, listStaffUsers, updateStaffUser } from "@/lib/server/staff";
import { FLOOR_MODULES, type FloorModule } from "@/lib/access";
import { useStaff } from "@/hooks/use-staff";
import { formatDay } from "@/lib/format";
import type { StaffAccount, StaffRole } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { KpiPill } from "@/components/kpi-pill";

export const Route = createFileRoute("/admin/users")({ component: UsersPage });

const COLS = "md:grid-cols-[1.1fr_0.9fr_0.8fr_1.5fr_0.6fr_1.5fr]";

function UsersPage() {
  const staff = useStaff();
  const qc = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "disabled">("all");

  const users = useQuery({
    queryKey: ["staff-users"],
    queryFn: () => listStaffUsers(),
    enabled: staff.can("users"),
  });

  if (!staff.can("users")) return <div className="min-h-40" />;

  const rows = users.data ?? [];
  const shown = statusFilter === "all" ? rows : rows.filter((u) => u.status === statusFilter);

  return (
    <div className="space-y-4">
      <header>
        <p className="text-[0.7rem] uppercase tracking-[0.18em] text-muted">Access</p>
        <h1 className="mt-1 font-display text-3xl font-semibold">User master</h1>
        <p className="mt-2 text-sm text-muted">Allow or revoke each desk for any login.</p>
      </header>

      <div className="grid grid-cols-3 gap-3">
        <KpiPill label="All" value={rows.length} active={statusFilter === "all"} onClick={() => setStatusFilter("all")} />
        <KpiPill
          label="Active"
          value={rows.filter((u) => u.status === "active").length}
          active={statusFilter === "active"}
          onClick={() => setStatusFilter("active")}
        />
        <KpiPill
          label="Disabled"
          value={rows.filter((u) => u.status === "disabled").length}
          active={statusFilter === "disabled"}
          onClick={() => setStatusFilter("disabled")}
        />
      </div>

      <Card className="flex items-center px-4 py-3">
        <Button onClick={() => setCreating((v) => !v)}>{creating ? "Close" : "Create user"}</Button>
      </Card>

      {creating && (
        <CreateUserForm
          actor={staff.username}
          onDone={() => {
            setCreating(false);
            void qc.invalidateQueries({ queryKey: ["staff-users"] });
          }}
        />
      )}

      <Card className="overflow-hidden p-0">
        <div
          className={`hidden gap-3 border-b border-line px-4 py-2.5 text-[0.65rem] uppercase tracking-[0.14em] text-muted md:grid ${COLS}`}
        >
          <span>User</span>
          <span>Title</span>
          <span>Role</span>
          <span>Permissions</span>
          <span>Status</span>
          <span>Actions</span>
        </div>
        <ul>
          {shown.map((u) => (
            <li key={u.id} className="border-b border-line last:border-0">
              <UserRow user={u} actor={staff.username} self={u.username === staff.username} />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function GhostAction({
  children,
  onClick,
  disabled,
  danger,
}: {
  children: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`h-8 rounded-md px-2.5 text-xs font-medium shadow-[0_0_0_1px_var(--color-line)] disabled:opacity-40 ${
        danger ? "bg-surface text-danger hover:bg-danger-bg" : "bg-surface text-ink hover:bg-paper"
      }`}
    >
      {children}
    </button>
  );
}

function UserRow({ user, actor, self }: { user: StaffAccount; actor: string; self: boolean }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [pw, setPw] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const original = user.username === "admin";
  const allOn = FLOOR_MODULES.every((m) => user.permissions.includes(m.id));

  const save = useMutation({
    mutationFn: (patch: Parameters<typeof updateStaffUser>[0]["data"]) => updateStaffUser({ data: patch }),
    onSuccess: () => {
      toast.success("Saved");
      void qc.invalidateQueries({ queryKey: ["staff-users"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });
  const remove = useMutation({
    mutationFn: () => deleteStaffUser({ data: { actor, id: user.id } }),
    onSuccess: () => {
      toast.success("Deleted");
      void qc.invalidateQueries({ queryKey: ["staff-users"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function toggle(mod: FloorModule, allow: boolean) {
    const next = allow ? [...user.permissions, mod] : user.permissions.filter((p) => p !== mod);
    if (next.length === 0) {
      toast.error("Keep at least one permission");
      return;
    }
    save.mutate({ actor, id: user.id, permissions: next as FloorModule[] });
  }

  return (
    <div className="px-4 py-3">
      <div className={`grid items-start gap-3 ${COLS}`}>
        <div>
          <p className="font-medium">{user.display_name}</p>
          <p className="text-xs text-muted">@{user.username}</p>
        </div>
        <p className="text-sm">{user.title || "—"}</p>
        <div>
          {user.role === "admin" ? (
            <Badge tone="ink" className="gap-1 normal-case tracking-normal">
              <Lock className="size-3" />
              {allOn ? "owner" : "admin"}
            </Badge>
          ) : (
            <span className="text-sm text-muted">staff</span>
          )}
        </div>
        <div className="space-y-1">
          {allOn && user.role === "admin" ? (
            <Badge tone="assigned" className="mb-1 normal-case tracking-normal">
              All (owner)
            </Badge>
          ) : null}
          {FLOOR_MODULES.map((mod) => {
            const on = user.permissions.includes(mod.id);
            return (
              <div key={mod.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="inline-flex items-center gap-2">
                  <span className={`size-2 rounded-full ${on ? "bg-ok" : "bg-subtle"}`} />
                  <span className={on ? "text-ink" : "text-muted"}>{mod.label}</span>
                </span>
                <button
                  type="button"
                  className={`h-7 rounded-full px-2.5 text-xs font-medium ${
                    on ? "bg-ok-bg text-ok" : "bg-paper text-muted"
                  }`}
                  onClick={() => toggle(mod.id, !on)}
                  disabled={save.isPending}
                >
                  {on ? "Revoke" : "Allow"}
                </button>
              </div>
            );
          })}
        </div>
        <Badge tone={user.status === "active" ? "assigned" : "sold"} className="normal-case tracking-normal">
          {user.status === "active" ? "Active" : "Disabled"}
        </Badge>
        <div className="flex flex-wrap gap-1.5">
          <GhostAction onClick={() => setResetting((v) => !v)}>Reset PW</GhostAction>
          <GhostAction
            disabled={save.isPending || self}
            onClick={() =>
              save.mutate({
                actor,
                id: user.id,
                status: user.status === "active" ? "disabled" : "active",
              })
            }
          >
            {user.status === "active" ? "Disable" : "Enable"}
          </GhostAction>
          <GhostAction onClick={() => setOpen((v) => !v)}>Access</GhostAction>
          <GhostAction
            danger
            disabled={remove.isPending || self || original}
            onClick={() => {
              if (!confirmDelete) {
                setConfirmDelete(true);
                return;
              }
              remove.mutate();
            }}
          >
            {confirmDelete ? "Confirm" : "Delete"}
          </GhostAction>
        </div>
      </div>

      {resetting && (
        <form
          className="mt-3 flex flex-wrap items-end gap-2 rounded-xl bg-paper px-3 py-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (pw.length < 6) return;
            save.mutate({ actor, id: user.id, password: pw });
            setPw("");
            setResetting(false);
          }}
        >
          <div className="min-w-40 flex-1">
            <Label htmlFor={`pw-${user.id}`}>New password</Label>
            <Input
              id={`pw-${user.id}`}
              className="mt-1.5"
              type="password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              minLength={6}
              autoFocus
            />
          </div>
          <Button type="submit" variant="secondary" disabled={pw.length < 6 || save.isPending}>
            Save password
          </Button>
        </form>
      )}

      {open && (
        <div className="mt-3 space-y-3 rounded-xl bg-paper px-3 py-3">
          <p className="text-xs text-muted">
            Added by {user.created_by} · {formatDay(user.created_at)}
          </p>
          <AccessFields user={user} actor={actor} onSave={(patch) => save.mutate(patch)} busy={save.isPending} />
        </div>
      )}
    </div>
  );
}

function AccessFields({
  user,
  actor,
  onSave,
  busy,
}: {
  user: StaffAccount;
  actor: string;
  onSave: (patch: Parameters<typeof updateStaffUser>[0]["data"]) => void;
  busy: boolean;
}) {
  const [displayName, setDisplayName] = useState(user.display_name);
  const [title, setTitle] = useState(user.title);
  return (
    <form
      className="grid gap-2 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ actor, id: user.id, display_name: displayName, title });
      }}
    >
      <div>
        <Label htmlFor={`dn-${user.id}`}>Display name</Label>
        <Input id={`dn-${user.id}`} className="mt-1.5" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
      </div>
      <div>
        <Label htmlFor={`ti-${user.id}`}>Title</Label>
        <Input id={`ti-${user.id}`} className="mt-1.5" value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="sm:col-span-2">
        <Button type="submit" variant="secondary" disabled={busy}>
          Save name
        </Button>
      </div>
    </form>
  );
}

function CreateUserForm({ actor, onDone }: { actor: string; onDone: () => void }) {
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [title, setTitle] = useState("Team Member");
  const [role, setRole] = useState<StaffRole>("staff");
  const [perms, setPerms] = useState<FloorModule[]>(["catalog", "bills"]);

  const modules = useMemo(() => (role === "admin" ? FLOOR_MODULES.map((m) => m.id) : perms), [role, perms]);

  const create = useMutation({
    mutationFn: () =>
      createStaffUser({
        data: { actor, username, password, role, display_name: displayName, title, permissions: modules },
      }),
    onSuccess: (user) => {
      toast.success(`Created ${user.username}`);
      onDone();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <form
      className="space-y-3 rounded-2xl bg-surface p-4 shadow-[var(--shadow-card)]"
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate();
      }}
    >
      <h2 className="font-display text-lg font-semibold">New login</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="nd">Display name</Label>
          <Input id="nd" className="mt-1.5" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Amit" />
        </div>
        <div>
          <Label htmlFor="nu">Username</Label>
          <Input id="nu" className="mt-1.5" value={username} onChange={(e) => setUsername(e.target.value)} required />
        </div>
        <div>
          <Label htmlFor="nt">Title</Label>
          <Input id="nt" className="mt-1.5" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="np">Password</Label>
          <Input
            id="np"
            className="mt-1.5"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
            required
          />
        </div>
      </div>
      <div>
        <Label>Role</Label>
        <div className="mt-1.5 flex gap-2">
          <button
            type="button"
            onClick={() => setRole("staff")}
            className={`h-11 flex-1 rounded-md text-sm ${role === "staff" ? "bg-accent text-accent-fg" : "bg-paper"}`}
          >
            Staff
          </button>
          <button
            type="button"
            onClick={() => setRole("admin")}
            className={`h-11 flex-1 rounded-md text-sm ${role === "admin" ? "bg-accent text-accent-fg" : "bg-paper"}`}
          >
            Admin
          </button>
        </div>
      </div>
      {role === "staff" && (
        <div className="grid gap-2 sm:grid-cols-2">
          {FLOOR_MODULES.map((mod) => {
            const on = perms.includes(mod.id);
            return (
              <button
                key={mod.id}
                type="button"
                className="flex h-11 items-center justify-between rounded-lg bg-paper px-3 text-sm"
                onClick={() => setPerms((cur) => (on ? cur.filter((p) => p !== mod.id) : [...cur, mod.id]))}
              >
                <span className="inline-flex items-center gap-2">
                  <span className={`size-2 rounded-full ${on ? "bg-ok" : "bg-subtle"}`} />
                  {mod.label}
                </span>
                <span className="text-xs text-muted">{on ? "Revoke" : "Allow"}</span>
              </button>
            );
          })}
        </div>
      )}
      <Button type="submit" className="w-full" disabled={create.isPending || !username || password.length < 6}>
        {create.isPending ? "Saving…" : "Create user"}
      </Button>
    </form>
  );
}
