import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSql } from "@/lib/db";
import { toIso } from "@/lib/format";
import { parsePermissions, serializePermissions, type FloorModule } from "@/lib/access";
import type { StaffAccount, StaffRole, StaffStatus } from "@/lib/types";

type StaffRow = {
  id: string;
  username: string;
  password_hash: string;
  role: string;
  display_name?: string | null;
  title?: string | null;
  permissions?: string | null;
  status?: string | null;
  created_at: unknown;
  created_by: string;
};

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function prettyName(username: string) {
  return username.slice(0, 1).toUpperCase() + username.slice(1);
}

function mapUser(row: StaffRow): StaffAccount {
  const role = (row.role === "admin" ? "admin" : "staff") as StaffRole;
  return {
    id: row.id,
    username: row.username,
    display_name: (row.display_name ?? "").trim() || prettyName(row.username),
    title: row.title ?? (role === "admin" ? "Owner" : "Team Member"),
    role,
    permissions: parsePermissions(row.permissions, role),
    status: row.status === "disabled" ? "disabled" : "active",
    created_at: toIso(row.created_at),
    created_by: row.created_by,
  };
}

const SELECT_USER = `select id, username, password_hash, role, display_name, title, permissions, status, created_at, created_by from staff_users`;

async function requireAdminActor(sql: Awaited<ReturnType<typeof getSql>>, actorName: string) {
  const rows = await sql.query<StaffRow>(SELECT_USER + " where username = $1", [actorName.trim().toLowerCase()]);
  const actor = rows[0] ? mapUser(rows[0]) : null;
  if (!actor || actor.status !== "active") throw new Error("Unknown actor.");
  if (!actor.permissions.includes("users")) throw new Error("Only User master can change people.");
  return actor;
}

export const staffSignIn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      username: z.string().trim().min(1).max(32),
      password: z.string().min(1).max(64),
    }),
  )
  .handler(async ({ data }): Promise<{ username: string; role: StaffRole; permissions: FloorModule[]; title: string }> => {
    const sql = await getSql();
    const username = data.username.trim().toLowerCase();
    const rows = await sql.query<StaffRow>(SELECT_USER + " where username = $1", [username]);
    const row = rows[0];
    if (!row) throw new Error("Unknown username.");
    const user = mapUser(row);
    if (user.status === "disabled") throw new Error("This login is disabled.");
    const hash = await sha256(data.password);
    if (hash !== row.password_hash) throw new Error("Wrong password.");
    return { username: user.username, role: user.role, permissions: user.permissions as FloorModule[], title: user.title };
  });

export const verifyStaffPassword = createServerFn({ method: "POST" })
  .validator(z.object({ username: z.string().trim().min(1), password: z.string().min(1) }))
  .handler(async ({ data }): Promise<boolean> => {
    const sql = await getSql();
    const username = data.username.trim().toLowerCase();
    const [row] = await sql<StaffRow>`select password_hash, status from staff_users where username = ${username}`;
    if (!row || row.status === "disabled") return false;
    const hash = await sha256(data.password);
    return hash === row.password_hash;
  });

export const listStaffUsers = createServerFn({ method: "GET" }).handler(async (): Promise<StaffAccount[]> => {
  const sql = await getSql();
  const rows = await sql.query<StaffRow>(SELECT_USER + " order by role, username");
  return rows.map(mapUser);
});

const userFields = z.object({
  actor: z.string().trim().min(1),
  username: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(/^[a-zA-Z0-9._-]+$/, "Use letters, numbers, dot, dash or underscore."),
  password: z.string().min(6).max(64),
  role: z.enum(["admin", "staff"]),
  display_name: z.string().trim().max(40).optional(),
  title: z.string().trim().max(40).optional(),
  permissions: z.array(z.enum(["floor", "scan", "tags", "catalog", "bills", "users"])).min(1),
});

export const createStaffUser = createServerFn({ method: "POST" })
  .validator(userFields)
  .handler(async ({ data }): Promise<StaffAccount> => {
    const sql = await getSql();
    await requireAdminActor(sql, data.actor);
    const username = data.username.trim().toLowerCase();
    const [existing] = await sql<{ id: string }>`select id from staff_users where username = ${username}`;
    if (existing) throw new Error("That username is already taken.");
    const id = `usr_${crypto.randomUUID().slice(0, 8)}`;
    const password_hash = await sha256(data.password);
    const title = data.title?.trim() || (data.role === "admin" ? "Owner" : "Team Member");
    const display_name = data.display_name?.trim() || prettyName(username);
    const permissions = serializePermissions(data.permissions);
    const [row] = await sql<StaffRow>`
      insert into staff_users (id, username, password_hash, role, display_name, title, permissions, status, created_by)
      values (${id}, ${username}, ${password_hash}, ${data.role}, ${display_name}, ${title}, ${permissions}, 'active', ${data.actor.trim().toLowerCase()})
      returning id, username, password_hash, role, display_name, title, permissions, status, created_at, created_by
    `;
    return mapUser(row);
  });

export const updateStaffUser = createServerFn({ method: "POST" })
  .validator(
    z.object({
      actor: z.string().trim().min(1),
      id: z.string().min(1),
      display_name: z.string().trim().max(40).optional(),
      title: z.string().trim().max(40).optional(),
      role: z.enum(["admin", "staff"]).optional(),
      permissions: z.array(z.enum(["floor", "scan", "tags", "catalog", "bills", "users"])).optional(),
      status: z.enum(["active", "disabled"]).optional(),
      password: z.string().min(6).max(64).optional(),
    }),
  )
  .handler(async ({ data }): Promise<StaffAccount> => {
    const sql = await getSql();
    const actor = await requireAdminActor(sql, data.actor);
    const rows = await sql.query<StaffRow>(SELECT_USER + " where id = $1", [data.id]);
    if (!rows[0]) throw new Error("User not found.");
    const current = mapUser(rows[0]);
    const nextPerms = data.permissions ?? current.permissions;
    const nextStatus = data.status ?? current.status;

    if (current.permissions.includes("users") && (!nextPerms.includes("users") || nextStatus === "disabled")) {
      const others = await sql.query<StaffRow>(SELECT_USER + " where id <> $1", [current.id]);
      const still = others.map(mapUser).filter((u) => u.status === "active" && u.permissions.includes("users"));
      if (still.length === 0) throw new Error("Keep at least one active User master.");
    }

    if (current.username === actor.username && nextStatus === "disabled") {
      throw new Error("You cannot disable your own login.");
    }

    const title = data.title ?? current.title;
    const display_name = data.display_name ?? current.display_name;
    const role = data.role ?? current.role;
    const permissions = serializePermissions(nextPerms as FloorModule[]);
    let password_hash = rows[0].password_hash;
    if (data.password) password_hash = await sha256(data.password);

    await sql`
      update staff_users
      set display_name = ${display_name}, title = ${title}, role = ${role}, permissions = ${permissions}, status = ${nextStatus}, password_hash = ${password_hash}
      where id = ${current.id}
    `;
    const next = await sql.query<StaffRow>(SELECT_USER + " where id = $1", [current.id]);
    return mapUser(next[0]);
  });

export const deleteStaffUser = createServerFn({ method: "POST" })
  .validator(z.object({ actor: z.string().trim().min(1), id: z.string().min(1) }))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const actor = await requireAdminActor(sql, data.actor);
    const rows = await sql.query<StaffRow>(SELECT_USER + " where id = $1", [data.id]);
    if (!rows[0]) throw new Error("User not found.");
    const current = mapUser(rows[0]);
    if (current.username === actor.username) throw new Error("You cannot delete your own login.");
    if (current.username === "admin") throw new Error("The original admin login stays.");
    if (current.permissions.includes("users")) {
      const others = await sql.query<StaffRow>(SELECT_USER + " where id <> $1", [current.id]);
      const still = others.map(mapUser).filter((u) => u.status === "active" && u.permissions.includes("users"));
      if (still.length === 0) throw new Error("Keep at least one User master.");
    }
    await sql`delete from staff_users where id = ${current.id}`;
    return { ok: true };
  });

