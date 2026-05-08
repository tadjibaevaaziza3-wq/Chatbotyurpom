import Link from "next/link";

export const dynamic = "force-dynamic";

const sections: Array<{
  title: string;
  resource: string;
  endpoints: Array<{ method: string; path: string; desc: string }>;
}> = [
  {
    title: "Auth",
    resource: "auth",
    endpoints: [
      { method: "GET", path: "/api/v1/me", desc: "Verify the current API key" },
    ],
  },
  {
    title: "Contacts",
    resource: "contacts",
    endpoints: [
      { method: "GET", path: "/api/v1/contacts", desc: "List contacts (cursor)" },
      { method: "POST", path: "/api/v1/contacts", desc: "Create a contact" },
      { method: "GET", path: "/api/v1/contacts/{id}", desc: "Get one contact" },
      { method: "PATCH", path: "/api/v1/contacts/{id}", desc: "Update contact" },
      { method: "DELETE", path: "/api/v1/contacts/{id}", desc: "Delete contact" },
    ],
  },
  {
    title: "Companies",
    resource: "companies",
    endpoints: [
      { method: "GET", path: "/api/v1/companies", desc: "List companies" },
      { method: "POST", path: "/api/v1/companies", desc: "Create company" },
      { method: "GET", path: "/api/v1/companies/{id}", desc: "Get company" },
      { method: "PATCH", path: "/api/v1/companies/{id}", desc: "Update company" },
      { method: "DELETE", path: "/api/v1/companies/{id}", desc: "Delete" },
    ],
  },
  {
    title: "Pipelines & Stages",
    resource: "pipelines",
    endpoints: [
      { method: "GET", path: "/api/v1/pipelines", desc: "List with stages" },
      { method: "POST", path: "/api/v1/pipelines", desc: "Create pipeline" },
      { method: "PATCH", path: "/api/v1/pipelines/{id}", desc: "Update pipeline" },
      { method: "DELETE", path: "/api/v1/pipelines/{id}", desc: "Delete" },
      { method: "POST", path: "/api/v1/stages", desc: "Add stage to pipeline" },
      { method: "PATCH", path: "/api/v1/stages/{id}", desc: "Update stage" },
      { method: "DELETE", path: "/api/v1/stages/{id}", desc: "Delete stage" },
    ],
  },
  {
    title: "Deals",
    resource: "deals",
    endpoints: [
      { method: "GET", path: "/api/v1/deals", desc: "List deals" },
      { method: "POST", path: "/api/v1/deals", desc: "Create deal" },
      { method: "GET", path: "/api/v1/deals/{id}", desc: "Get deal" },
      { method: "PATCH", path: "/api/v1/deals/{id}", desc: "Update / move stage" },
      { method: "DELETE", path: "/api/v1/deals/{id}", desc: "Delete deal" },
    ],
  },
  {
    title: "Activities",
    resource: "activities",
    endpoints: [
      { method: "GET", path: "/api/v1/activities", desc: "List activities" },
      { method: "POST", path: "/api/v1/activities", desc: "Log activity" },
      { method: "GET", path: "/api/v1/activities/{id}", desc: "Get activity" },
      { method: "PATCH", path: "/api/v1/activities/{id}", desc: "Update" },
      { method: "DELETE", path: "/api/v1/activities/{id}", desc: "Delete" },
    ],
  },
  {
    title: "Notes",
    resource: "notes",
    endpoints: [
      { method: "GET", path: "/api/v1/notes", desc: "List notes" },
      { method: "POST", path: "/api/v1/notes", desc: "Add note (link to contact/deal/company)" },
      { method: "GET", path: "/api/v1/notes/{id}", desc: "Get note" },
      { method: "PATCH", path: "/api/v1/notes/{id}", desc: "Edit note" },
      { method: "DELETE", path: "/api/v1/notes/{id}", desc: "Delete" },
    ],
  },
  {
    title: "Tasks",
    resource: "tasks",
    endpoints: [
      { method: "GET", path: "/api/v1/tasks", desc: "List tasks" },
      { method: "POST", path: "/api/v1/tasks", desc: "Create task" },
      { method: "GET", path: "/api/v1/tasks/{id}", desc: "Get task" },
      { method: "PATCH", path: "/api/v1/tasks/{id}", desc: "Update / mark done" },
      { method: "DELETE", path: "/api/v1/tasks/{id}", desc: "Delete" },
    ],
  },
];

export default function ApiDocsPage() {
  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-semibold">CRM REST API</h1>
        <p className="text-sm text-neutral-600 mt-1">
          The CRM exposes a versioned REST API at{" "}
          <code className="font-mono">/api/v1</code>. All endpoints are
          workspace-scoped via API key. JSON in / JSON out. Cursor pagination
          (<code>?cursor=...</code>, <code>?limit=...</code>) and{" "}
          <code>?q=...</code> search where applicable.
        </p>
      </div>

      <div className="rounded border bg-white p-4 space-y-3">
        <h2 className="text-sm font-semibold">Authentication</h2>
        <p className="text-sm">
          Send your API key in the <code>Authorization</code> header:
        </p>
        <pre className="rounded bg-neutral-900 text-neutral-100 p-3 text-xs overflow-x-auto">
          {`curl https://YOUR-APP/api/v1/me \\
  -H "Authorization: Bearer crm_live_..."`}
        </pre>
        <p className="text-sm">
          Issue keys at{" "}
          <Link href="/admin/crm/api-keys" className="text-blue-600 underline">
            /admin/crm/api-keys
          </Link>
          . Each key has its own scope set; keys are scoped to one workspace.
        </p>
      </div>

      {sections.map((s) => (
        <section key={s.title} className="rounded border bg-white p-4">
          <h2 className="text-sm font-semibold mb-2">{s.title}</h2>
          <table className="w-full text-sm">
            <thead className="text-xs uppercase text-neutral-500">
              <tr>
                <th className="text-left p-2 w-20">Method</th>
                <th className="text-left p-2">Path</th>
                <th className="text-left p-2">Description</th>
              </tr>
            </thead>
            <tbody>
              {s.endpoints.map((e) => (
                <tr key={`${e.method} ${e.path}`} className="border-t">
                  <td className="p-2 font-mono text-xs">
                    <span
                      className={`rounded px-1.5 py-0.5 ${
                        e.method === "GET"
                          ? "bg-blue-50 text-blue-800"
                          : e.method === "POST"
                            ? "bg-green-50 text-green-800"
                            : e.method === "PATCH"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-red-50 text-red-800"
                      }`}
                    >
                      {e.method}
                    </span>
                  </td>
                  <td className="p-2 font-mono text-xs">{e.path}</td>
                  <td className="p-2 text-neutral-700">{e.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}

      <section className="rounded border bg-white p-4">
        <h2 className="text-sm font-semibold mb-2">Example</h2>
        <pre className="rounded bg-neutral-900 text-neutral-100 p-3 text-xs overflow-x-auto whitespace-pre-wrap">
          {`# Create a contact
curl -X POST https://YOUR-APP/api/v1/contacts \\
  -H "Authorization: Bearer crm_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{
    "firstName": "Jane",
    "lastName": "Doe",
    "email": "jane@acme.com",
    "status": "lead"
  }'

# Create a deal in the default pipeline
curl -X POST https://YOUR-APP/api/v1/deals \\
  -H "Authorization: Bearer crm_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "Acme - SaaS plan",
    "pipelineId": "pln_...",
    "stageId": "stg_...",
    "value": 4800,
    "currency": "USD",
    "contactId": "con_..."
  }'

# List with cursor
curl "https://YOUR-APP/api/v1/contacts?limit=100&q=jane" \\
  -H "Authorization: Bearer crm_live_..."`}
        </pre>
      </section>
    </div>
  );
}
