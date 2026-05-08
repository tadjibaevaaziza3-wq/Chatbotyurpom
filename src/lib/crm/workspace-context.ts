import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { auth } from "@/lib/auth";

const COOKIE = "crm_workspace_id";

export type AdminWorkspaceContext = {
  adminId: string;
  workspaceId: string;
  workspace: typeof schema.workspaces.$inferSelect;
  role: "owner" | "admin" | "member" | "viewer";
  isSuperAdmin: boolean;
};

export async function listAdminWorkspaces(adminId: string, isSuperAdmin: boolean) {
  if (isSuperAdmin) {
    return db
      .select()
      .from(schema.workspaces)
      .orderBy(schema.workspaces.createdAt);
  }
  const rows = await db
    .select({
      ws: schema.workspaces,
      role: schema.workspaceMembers.role,
    })
    .from(schema.workspaceMembers)
    .innerJoin(
      schema.workspaces,
      eq(schema.workspaceMembers.workspaceId, schema.workspaces.id),
    )
    .where(eq(schema.workspaceMembers.adminId, adminId));
  return rows.map((r) => r.ws);
}

export async function getCurrentAdminContext(): Promise<AdminWorkspaceContext | null> {
  const session = await auth();
  if (!session?.user) return null;
  const adminId = (session.user as unknown as { adminId?: string }).adminId;
  const role = (session.user as unknown as { role?: string }).role ?? "admin";
  if (!adminId) return null;
  const isSuperAdmin = role === "super_admin";

  const jar = await cookies();
  const cookieWs = jar.get(COOKIE)?.value;

  let chosen: typeof schema.workspaces.$inferSelect | null = null;

  if (cookieWs) {
    const [w] = await db
      .select()
      .from(schema.workspaces)
      .where(eq(schema.workspaces.id, cookieWs));
    if (w) chosen = w;
  }

  if (!chosen) {
    const list = await listAdminWorkspaces(adminId, isSuperAdmin);
    chosen = list[0] ?? null;
  }
  if (!chosen) return null;

  let memberRole: "owner" | "admin" | "member" | "viewer" = "owner";
  if (!isSuperAdmin) {
    const [m] = await db
      .select()
      .from(schema.workspaceMembers)
      .where(eq(schema.workspaceMembers.workspaceId, chosen.id));
    memberRole = m?.role ?? "viewer";
  }

  return {
    adminId,
    workspaceId: chosen.id,
    workspace: chosen,
    role: memberRole,
    isSuperAdmin,
  };
}

export const WORKSPACE_COOKIE = COOKIE;
