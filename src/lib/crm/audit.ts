import { db, schema } from "@/db/client";

export type AuditActor =
  | { type: "admin"; id: string }
  | { type: "api_key"; id: string }
  | { type: "system" };

export async function audit(input: {
  workspaceId: string;
  actor: AuditActor;
  action: string;
  entityType: string;
  entityId: string;
  diff?: Record<string, unknown>;
}) {
  try {
    await db.insert(schema.crmAuditLog).values({
      workspaceId: input.workspaceId,
      actorType: input.actor.type,
      actorId: "id" in input.actor ? input.actor.id : null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      diff: input.diff,
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn("[crm audit] insert failed", err);
  }
}
