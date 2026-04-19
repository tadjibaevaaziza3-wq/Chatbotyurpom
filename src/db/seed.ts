import "dotenv/config";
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

  // eslint-disable-next-line no-console
  console.log("Seeded super admin + pricing config");
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
