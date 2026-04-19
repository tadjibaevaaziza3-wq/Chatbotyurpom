"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { inngest } from "@/inngest/client";
import { auth } from "@/lib/auth";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user) throw new Error("unauthorized");
  return session;
}

export async function updateCourseStatus(
  courseId: string,
  status: "draft" | "published" | "archived",
) {
  await requireAdmin();
  await db
    .update(schema.courses)
    .set({ status })
    .where(eq(schema.courses.id, courseId));
  revalidatePath(`/admin/courses/${courseId}`);
  revalidatePath("/admin/courses");
}

export async function launchPromoCampaign(courseId: string, formData: FormData) {
  await requireAdmin();
  const platforms = formData.getAll("platform").map(String);
  const languages = formData.getAll("language").map(String) as (
    | "ru"
    | "uz"
    | "en"
  )[];
  const angle = String(formData.get("angle") ?? "") || undefined;
  await inngest.send({
    name: "marketing/promo.generate",
    data: {
      courseId,
      platforms: platforms.length ? platforms : undefined,
      languages: languages.length ? languages : undefined,
      angle,
    },
  });
  revalidatePath(`/admin/courses/${courseId}`);
}
