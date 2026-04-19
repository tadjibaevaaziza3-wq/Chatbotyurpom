import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";

export const dynamic = "force-dynamic";

export default async function LeadDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [lead] = await db
    .select()
    .from(schema.leads)
    .where(eq(schema.leads.id, id));
  if (!lead) notFound();

  const [course] = await db
    .select()
    .from(schema.courses)
    .where(eq(schema.courses.id, lead.courseId));

  const messages = await db
    .select()
    .from(schema.leadMessages)
    .where(eq(schema.leadMessages.leadId, id))
    .orderBy(asc(schema.leadMessages.createdAt));

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">
        Lead: {lead.name ?? lead.email ?? "—"}
      </h1>
      <div className="rounded border bg-white p-4 grid sm:grid-cols-2 gap-3 text-sm">
        <Row label="Course" value={course?.title ?? "—"} />
        <Row label="Status" value={lead.status} />
        <Row label="Source" value={lead.source} />
        <Row label="Language" value={lead.language} />
        <Row label="Email" value={lead.email ?? "—"} />
        <Row label="Phone" value={lead.phone ?? "—"} />
        <Row
          label="Telegram"
          value={
            lead.telegramUsername
              ? `@${lead.telegramUsername}`
              : lead.telegramId
                ? String(lead.telegramId)
                : "—"
          }
        />
        <Row label="Drip step" value={`${lead.dripStep}/5`} />
        <Row
          label="Next drip"
          value={lead.nextDripAt?.toISOString() ?? "—"}
        />
        <Row label="UTM source" value={lead.utmSource ?? "—"} />
        <Row label="UTM campaign" value={lead.utmCampaign ?? "—"} />
        <Row label="Created" value={new Date(lead.createdAt).toLocaleString()} />
      </div>

      <div>
        <h2 className="font-semibold mb-3">Conversation</h2>
        <div className="space-y-3">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`rounded border p-4 bg-white ${
                m.direction === "outbound" ? "border-indigo-200" : "border-neutral-200"
              }`}
            >
              <div className="text-xs uppercase tracking-wider text-neutral-500 mb-2">
                {m.direction} · {m.channel}
                {m.aiGenerated ? " · AI" : ""} ·{" "}
                {new Date(m.createdAt).toLocaleString()}
              </div>
              {m.subject && (
                <div className="font-medium text-sm mb-1">{m.subject}</div>
              )}
              <div className="text-sm whitespace-pre-line">{m.body}</div>
            </div>
          ))}
          {!messages.length && (
            <div className="text-sm text-neutral-500">
              No messages yet — first drip fires shortly after signup.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wider text-neutral-500">
        {label}
      </div>
      <div className="mt-1">{value}</div>
    </div>
  );
}
