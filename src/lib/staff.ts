import { create } from "zustand";
import { persist } from "zustand/middleware";
import { staffSignIn } from "@/lib/server/staff";
import { defaultPermissions, type FloorModule } from "@/lib/access";
import type { StaffRole } from "@/lib/types";

type StaffState = {
  authed: boolean;
  username: string;
  role: StaffRole | null;
  title: string;
  permissions: FloorModule[];
  login: (username: string, password: string) => Promise<{ role: StaffRole; permissions: FloorModule[] }>;
  logout: () => void;
};

export const useStaffStore = create<StaffState>()(
  persist(
    (set) => ({
      authed: false,
      username: "",
      role: null,
      title: "",
      permissions: [],
      login: async (username, password) => {
        const res = await staffSignIn({ data: { username, password } });
        set({
          authed: true,
          username: res.username,
          role: res.role,
          title: res.title,
          permissions: res.permissions,
        });
        return { role: res.role, permissions: res.permissions };
      },
      logout: () => set({ authed: false, username: "", role: null, title: "", permissions: [] }),
    }),
    { name: "nook-staff" },
  ),
);

export function sessionPermissions(role: StaffRole | null, permissions: FloorModule[] | undefined): FloorModule[] {
  if (permissions && permissions.length) return permissions;
  return defaultPermissions(role ?? "staff");
}
