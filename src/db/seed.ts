import "dotenv/config";
import { eq } from "drizzle-orm";
import { db, schema } from "./client";

async function main() {
  const email = process.env.INITIAL_SUPER_ADMIN_EMAIL;
  if (!email) throw new Error("INITIAL_SUPER_ADMIN_EMAIL not set");

  await db
    .insert(schema.admins)
    .values({ email, name: "Super Admin", role: "super_admin" })
    .onConflictDoNothing();

  await db
    .insert(schema.pricingConfig)
    .values({})
    .onConflictDoNothing();

  const [admin] = await db
    .select()
    .from(schema.admins)
    .where(eq(schema.admins.email, email));

  const [existingWs] = await db
    .select()
    .from(schema.workspaces)
    .where(eq(schema.workspaces.slug, "demo"));

  if (!existingWs) {
    const [ws] = await db
      .insert(schema.workspaces)
      .values({
        name: "Demo workspace",
        slug: "demo",
        description: "Default sample workspace seeded by db:seed",
      })
      .returning();

    if (admin) {
      await db.insert(schema.workspaceMembers).values({
        workspaceId: ws.id,
        adminId: admin.id,
        role: "owner",
      });
    }

    const [pipeline] = await db
      .insert(schema.crmPipelines)
      .values({
        workspaceId: ws.id,
        name: "Sales",
        isDefault: true,
        description: "Default sales pipeline",
      })
      .returning();

    const stages = [
      { name: "Lead", probability: "0.10" },
      { name: "Qualified", probability: "0.30" },
      { name: "Proposal", probability: "0.50" },
      { name: "Negotiation", probability: "0.75" },
      { name: "Won", probability: "1.00", isWon: true },
      { name: "Lost", probability: "0.00", isLost: true },
    ];
    await db.insert(schema.crmStages).values(
      stages.map((s, i) => ({
        pipelineId: pipeline.id,
        name: s.name,
        position: i,
        probability: s.probability,
        isWon: s.isWon ?? false,
        isLost: s.isLost ?? false,
      })),
    );
  }

  // eslint-disable-next-line no-console
  console.log("Seeded super admin, pricing config, demo workspace");
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
