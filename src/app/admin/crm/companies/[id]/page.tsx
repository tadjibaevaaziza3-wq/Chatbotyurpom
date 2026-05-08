import { notFound } from "next/navigation";
import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { getCurrentAdminContext } from "@/lib/crm/workspace-context";
import { deleteCompany, updateCompany } from "../actions";

export const dynamic = "force-dynamic";

export default async function CompanyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await getCurrentAdminContext();
  if (!ctx) return null;
  const { id } = await params;

  const [company] = await db
    .select()
    .from(schema.crmCompanies)
    .where(
      and(
        eq(schema.crmCompanies.workspaceId, ctx.workspaceId),
        eq(schema.crmCompanies.id, id),
      ),
    );
  if (!company) notFound();

  const contacts = await db
    .select()
    .from(schema.crmContacts)
    .where(
      and(
        eq(schema.crmContacts.workspaceId, ctx.workspaceId),
        eq(schema.crmContacts.companyId, id),
      ),
    )
    .orderBy(desc(schema.crmContacts.createdAt));

  const deals = await db
    .select()
    .from(schema.crmDeals)
    .where(
      and(
        eq(schema.crmDeals.workspaceId, ctx.workspaceId),
        eq(schema.crmDeals.companyId, id),
      ),
    )
    .orderBy(desc(schema.crmDeals.createdAt));

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">{company.name}</h1>

      <div className="rounded border bg-white p-4 space-y-3">
        <form action={updateCompany} className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input type="hidden" name="id" value={company.id} />
          <Field name="name" label="Name" defaultValue={company.name} />
          <Field name="domain" label="Domain" defaultValue={company.domain ?? ""} />
          <Field name="industry" label="Industry" defaultValue={company.industry ?? ""} />
          <Field name="website" label="Website" defaultValue={company.website ?? ""} />
          <label className="md:col-span-3 text-sm">
            <span className="block text-xs text-neutral-500 mb-1">Description</span>
            <textarea
              name="description"
              defaultValue={company.description ?? ""}
              rows={3}
              className="w-full rounded border px-3 py-2 text-sm"
            />
          </label>
          <div className="md:col-span-3">
            <button className="rounded bg-black px-4 py-2 text-sm text-white">
              Save
            </button>
          </div>
        </form>
        <form action={deleteCompany}>
          <input type="hidden" name="id" value={company.id} />
          <button className="rounded border border-red-200 px-3 py-2 text-sm text-red-600 hover:bg-red-50">
            Delete company
          </button>
        </form>
      </div>

      <section>
        <h2 className="mb-2 text-sm font-semibold">People</h2>
        <ul className="space-y-1 text-sm">
          {contacts.map((c) => (
            <li key={c.id} className="rounded border bg-white px-3 py-2">
              <Link
                href={`/admin/crm/contacts/${c.id}`}
                className="text-blue-600 hover:underline"
              >
                {[c.firstName, c.lastName].filter(Boolean).join(" ") ||
                  c.email ||
                  "Contact"}
              </Link>
              <span className="ml-2 text-neutral-500">{c.jobTitle}</span>
            </li>
          ))}
          {!contacts.length && <li className="text-neutral-500">No contacts</li>}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold">Deals</h2>
        <ul className="space-y-1 text-sm">
          {deals.map((d) => (
            <li key={d.id} className="rounded border bg-white px-3 py-2 flex justify-between">
              <Link
                href={`/admin/crm/deals/${d.id}`}
                className="text-blue-600 hover:underline"
              >
                {d.name}
              </Link>
              <span className="text-neutral-500">
                ${Number(d.value).toLocaleString()} {d.currency} · {d.status}
              </span>
            </li>
          ))}
          {!deals.length && <li className="text-neutral-500">No deals</li>}
        </ul>
      </section>
    </div>
  );
}

function Field({
  name,
  label,
  defaultValue,
}: {
  name: string;
  label: string;
  defaultValue: string;
}) {
  return (
    <label className="text-sm">
      <span className="block text-xs text-neutral-500 mb-1">{label}</span>
      <input
        name={name}
        defaultValue={defaultValue}
        className="w-full rounded border px-3 py-2 text-sm"
      />
    </label>
  );
}
