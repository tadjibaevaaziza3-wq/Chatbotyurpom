"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { auth } from "@/lib/auth";

const schemaZ = z.object({
  anthropicMarkupMultiplier: z.coerce.number().positive(),
  replicateMarkupMultiplier: z.coerce.number().positive(),
  defaultTrialCreditsUsd: z.coerce.number().nonnegative(),
  autoRunEnabled: z.coerce.boolean().optional(),
});

export async function updatePricing(formData: FormData) {
  const s = await auth();
  if (!s?.user) throw new Error("unauthorized");

  const parsed = schemaZ.parse({
    anthropicMarkupMultiplier: formData.get("anthropicMarkupMultiplier"),
    replicateMarkupMultiplier: formData.get("replicateMarkupMultiplier"),
    defaultTrialCreditsUsd: formData.get("defaultTrialCreditsUsd"),
    autoRunEnabled: formData.get("autoRunEnabled"),
  });

  const [existing] = await db.select().from(schema.pricingConfig).limit(1);
  if (!existing) {
    await db.insert(schema.pricingConfig).values({
      anthropicMarkupMultiplier: String(parsed.anthropicMarkupMultiplier),
      replicateMarkupMultiplier: String(parsed.replicateMarkupMultiplier),
      defaultTrialCreditsUsd: String(parsed.defaultTrialCreditsUsd),
      autoRunEnabled: parsed.autoRunEnabled ?? true,
    });
  } else {
    await db.update(schema.pricingConfig).set({
      anthropicMarkupMultiplier: String(parsed.anthropicMarkupMultiplier),
      replicateMarkupMultiplier: String(parsed.replicateMarkupMultiplier),
      defaultTrialCreditsUsd: String(parsed.defaultTrialCreditsUsd),
      autoRunEnabled: parsed.autoRunEnabled ?? true,
    });
  }
  revalidatePath("/admin/settings");
}
