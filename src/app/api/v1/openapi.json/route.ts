import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  const spec = {
    openapi: "3.1.0",
    info: {
      title: "Universal CRM API",
      version: "1.0.0",
      description:
        "Multi-tenant CRM REST API. All endpoints require an API key scoped to a workspace.",
    },
    servers: [{ url: "/api/v1" }],
    components: {
      securitySchemes: {
        apiKey: { type: "http", scheme: "bearer" },
      },
      schemas: {
        Error: {
          type: "object",
          properties: {
            error: {
              type: "object",
              properties: {
                code: { type: "string" },
                message: { type: "string" },
                details: {},
              },
            },
          },
        },
      },
    },
    security: [{ apiKey: [] }],
    paths: Object.fromEntries(
      [
        "/me",
        "/contacts",
        "/contacts/{id}",
        "/companies",
        "/companies/{id}",
        "/pipelines",
        "/pipelines/{id}",
        "/stages",
        "/stages/{id}",
        "/deals",
        "/deals/{id}",
        "/activities",
        "/activities/{id}",
        "/notes",
        "/notes/{id}",
        "/tasks",
        "/tasks/{id}",
      ].map((p) => [
        p,
        {
          summary: p,
          parameters: p.includes("{id}")
            ? [
                {
                  name: "id",
                  in: "path",
                  required: true,
                  schema: { type: "string" },
                },
              ]
            : [],
        },
      ]),
    ),
  };
  return NextResponse.json(spec);
}
