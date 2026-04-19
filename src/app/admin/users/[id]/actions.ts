"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { auth } from "@/lib/auth";
import { getPricingConfig } from "@/lib/usage";

async function adminId(): Promise<string> {
  const s = await auth();
  const id = (s?.user as unknown as { adminId?: string } | undefined)?.adminId;
  if (!id) throw new Error("unauthorized");
  return id;
}

const idForm = z.object({ userId: z.string().min(1) });

export async function approveUser(formData: FormData) {
  const { userId } = idForm.parse({ userId: formData.get("userId") });
  const aid = await adminId();
  const pc = await getPricingConfig();
  const trial = Number(pc?.defaultTrialCreditsUsd ?? 1);

  await db.transaction(async (tx) => {
    await tx
      .update(schema.users)
      .set({
        approvalStatus: "approved",
        approvedBy: aid,
        approvedAt: new Date(),
        creditsRemaining: sql`GREATEST(${schema.users.creditsRemaining}, ${trial})`,
      })
      .where(eq(schema.users.id, userId));
    await tx.insert(schema.approvalAudit).values({
      adminId: aid,
      userId,
      action: "approve",
    });
  });
  revalidatePath(`/admin/users/${userId}`);
  revalidatePath("/admin/users");
}

export async function rejectUser(formData: FormData) {
  const { userId } = idForm.parse({ userId: formData.get("userId") });
  const aid = await adminId();
  await db.transaction(async (tx) => {
    await tx
      .update(schema.users)
      .set({ approvalStatus: "rejected" })
      .where(eq(schema.users.id, userId));
    await tx.insert(schema.approvalAudit).values({
      adminId: aid,
      userId,
      action: "reject",
    });
  });
  revalidatePath(`/admin/users/${userId}`);
}

export async function suspendUser(formData: FormData) {
  const { userId } = idForm.parse({ userId: formData.get("userId") });
  const aid = await adminId();
  await db.transaction(async (tx) => {
    await tx
      .update(schema.users)
      .set({ approvalStatus: "suspended" })
      .where(eq(schema.users.id, userId));
    await tx.insert(schema.approvalAudit).values({
      adminId: aid,
      userId,
      action: "suspend",
    });
  });
  revalidatePath(`/admin/users/${userId}`);
}

const adjust = z.object({
  userId: z.string().min(1),
  amount: z.coerce.number().finite(),
});

export async function adjustCredits(formData: FormData) {
  const { userId, amount } = adjust.parse({
    userId: formData.get("userId"),
    amount: formData.get("amount"),
  });
  await adminId();
  await db
    .update(schema.users)
    .set({
      creditsRemaining: sql`${schema.users.creditsRemaining} + ${amount.toFixed(4)}`,
    })
    .where(eq(schema.users.id, userId));
  revalidatePath(`/admin/users/${userId}`);
}
