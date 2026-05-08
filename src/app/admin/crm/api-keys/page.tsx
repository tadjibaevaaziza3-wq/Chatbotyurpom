import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { getCurrentAdminContext } from "@/lib/crm/workspace-context";
import { ALL_SCOPES } from "@/lib/crm/scopes";
import { consumeFlash, createKey, revokeKey } from "./actions";

export const dynamic = "force-dynamic";

export default async function ApiKeysPage() {
  const ctx = await getCurrentAdminContext();
  if (!ctx) return null;
  const flash = await consumeFlash();

  const keys = await db
    .select()
    .from(schema.crmApiKeys)
    .where(eq(schema.crmApiKeys.workspaceId, ctx.workspaceId))
    .orderBy(desc(schema.crmApiKeys.createdAt));

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">API Keys</h1>

      {flash && (
        <div className="rounded border border-amber-300 bg-amber-50 p-4 text-sm">
          <div className="font-semibold mb-1">
            Copy this key — it won&apos;t be shown again
          </div>
          <code className="block break-all rounded bg-white border p-2 font-mono text-xs">
            {flash}
          </code>
        </div>
      )}

      <div className="rounded border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
            <tr>
              <th className="text-left p-3">Name</th>
              <th className="text-left p-3">Prefix</th>
              <th className="text-left p-3">Scopes</th>
              <th className="text-left p-3">Last used</th>
              <th className="text-left p-3">Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {keys.map((k) => (
              <tr key={k.id} className="border-t">
                <td className="p-3 font-medium">{k.name}</td>
                <td className="p-3 font-mono text-xs">{k.keyPrefix}…</td>
                <td className="p-3 text-xs">{k.scopes.join(", ")}</td>
                <td className="p-3 text-xs text-neutral-500">
                  {k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleString() : "—"}
                </td>
                <td className="p-3 text-xs">
                  {k.revokedAt ? (
                    <span className="text-red-600">revoked</span>
                  ) : (
                    <span className="text-green-700">active</span>
                  )}
                </td>
                <td className="p-3 text-right">
                  {!k.revokedAt && (
                    <form action={revokeKey}>
                      <input type="hidden" name="id" value={k.id} />
                      <button className="text-xs text-red-600 hover:underline">
                        Revoke
                      </button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
            {!keys.length && (
              <tr>
                <td colSpan={6} className="p-4 text-center text-neutral-500">
                  No keys yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="rounded border bg-white p-4">
        <h2 className="text-sm font-semibold mb-3">Issue new key</h2>
        <form action={createKey} className="space-y-3">
          <input
            name="name"
            placeholder="e.g. Acme website integration"
            required
            className="w-full rounded border px-3 py-2 text-sm"
          />
          <fieldset className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
            <legend className="text-xs text-neutral-500 mb-1">
              Scopes (none = full access)
            </legend>
            {ALL_SCOPES.map((s) => (
              <label key={s} className="flex items-center gap-1">
                <input type="checkbox" name="scopes" value={s} />
                <span className="font-mono">{s}</span>
              </label>
            ))}
          </fieldset>
          <button className="rounded bg-black px-4 py-2 text-sm text-white">
            Create API key
          </button>
        </form>
      </div>
    </div>
  );
}
