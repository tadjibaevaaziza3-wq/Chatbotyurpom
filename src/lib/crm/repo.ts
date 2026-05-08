import { and, asc, desc, eq, ilike, lt, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { Errors } from "./errors";
import { paginate, type ListQuery } from "./request";

type AnyTable = typeof schema.crmContacts
  | typeof schema.crmCompanies
  | typeof schema.crmDeals
  | typeof schema.crmActivities
  | typeof schema.crmNotes
  | typeof schema.crmTasks
  | typeof schema.crmPipelines;

async function buildCursorFilter(table: AnyTable, cursor: string) {
  const [row] = await db
    .select({ createdAt: table.createdAt, id: table.id })
    .from(table)
    .where(eq(table.id, cursor));
  if (!row) return null;
  return or(
    lt(table.createdAt, row.createdAt),
    and(eq(table.createdAt, row.createdAt), lt(table.id, row.id))!,
  )!;
}

function searchFilter(cols: SQL[], q: string | undefined): SQL | null {
  if (!q || !cols.length) return null;
  const like = `%${q}%`;
  return or(...cols.map((c) => ilike(c as unknown as SQL<string>, like)))!;
}

export async function listContacts(workspaceId: string, q: ListQuery) {
  const t = schema.crmContacts;
  const filters: SQL[] = [eq(t.workspaceId, workspaceId)];
  const search = searchFilter(
    [t.firstName, t.lastName, t.email, t.phone] as unknown as SQL[],
    q.q,
  );
  if (search) filters.push(search);
  if (q.cursor) {
    const c = await buildCursorFilter(t, q.cursor);
    if (c) filters.push(c);
  }
  const rows = await db
    .select()
    .from(t)
    .where(and(...filters))
    .orderBy(desc(t.createdAt), desc(t.id))
    .limit(q.limit + 1);
  return paginate(rows, q.limit);
}

export async function listCompanies(workspaceId: string, q: ListQuery) {
  const t = schema.crmCompanies;
  const filters: SQL[] = [eq(t.workspaceId, workspaceId)];
  const search = searchFilter(
    [t.name, t.domain, t.industry] as unknown as SQL[],
    q.q,
  );
  if (search) filters.push(search);
  if (q.cursor) {
    const c = await buildCursorFilter(t, q.cursor);
    if (c) filters.push(c);
  }
  const rows = await db
    .select()
    .from(t)
    .where(and(...filters))
    .orderBy(desc(t.createdAt), desc(t.id))
    .limit(q.limit + 1);
  return paginate(rows, q.limit);
}

export async function listDeals(workspaceId: string, q: ListQuery) {
  const t = schema.crmDeals;
  const filters: SQL[] = [eq(t.workspaceId, workspaceId)];
  const search = searchFilter(
    [t.name, t.description] as unknown as SQL[],
    q.q,
  );
  if (search) filters.push(search);
  if (q.cursor) {
    const c = await buildCursorFilter(t, q.cursor);
    if (c) filters.push(c);
  }
  const rows = await db
    .select()
    .from(t)
    .where(and(...filters))
    .orderBy(desc(t.createdAt), desc(t.id))
    .limit(q.limit + 1);
  return paginate(rows, q.limit);
}

export async function listActivities(workspaceId: string, q: ListQuery) {
  const t = schema.crmActivities;
  const filters: SQL[] = [eq(t.workspaceId, workspaceId)];
  const search = searchFilter(
    [t.subject, t.description] as unknown as SQL[],
    q.q,
  );
  if (search) filters.push(search);
  if (q.cursor) {
    const c = await buildCursorFilter(t, q.cursor);
    if (c) filters.push(c);
  }
  const rows = await db
    .select()
    .from(t)
    .where(and(...filters))
    .orderBy(desc(t.createdAt), desc(t.id))
    .limit(q.limit + 1);
  return paginate(rows, q.limit);
}

export async function listNotes(workspaceId: string, q: ListQuery) {
  const t = schema.crmNotes;
  const filters: SQL[] = [eq(t.workspaceId, workspaceId)];
  const search = searchFilter([t.body] as unknown as SQL[], q.q);
  if (search) filters.push(search);
  if (q.cursor) {
    const c = await buildCursorFilter(t, q.cursor);
    if (c) filters.push(c);
  }
  const rows = await db
    .select()
    .from(t)
    .where(and(...filters))
    .orderBy(desc(t.createdAt), desc(t.id))
    .limit(q.limit + 1);
  return paginate(rows, q.limit);
}

export async function listTasks(workspaceId: string, q: ListQuery) {
  const t = schema.crmTasks;
  const filters: SQL[] = [eq(t.workspaceId, workspaceId)];
  const search = searchFilter(
    [t.title, t.description] as unknown as SQL[],
    q.q,
  );
  if (search) filters.push(search);
  if (q.cursor) {
    const c = await buildCursorFilter(t, q.cursor);
    if (c) filters.push(c);
  }
  const rows = await db
    .select()
    .from(t)
    .where(and(...filters))
    .orderBy(desc(t.createdAt), desc(t.id))
    .limit(q.limit + 1);
  return paginate(rows, q.limit);
}

export async function listPipelines(workspaceId: string) {
  return db
    .select()
    .from(schema.crmPipelines)
    .where(eq(schema.crmPipelines.workspaceId, workspaceId))
    .orderBy(asc(schema.crmPipelines.createdAt));
}

export async function listStagesForPipeline(pipelineId: string) {
  return db
    .select()
    .from(schema.crmStages)
    .where(eq(schema.crmStages.pipelineId, pipelineId))
    .orderBy(asc(schema.crmStages.position));
}

export async function getById<T extends AnyTable>(
  table: T,
  workspaceId: string,
  id: string,
  resource: string,
) {
  const [row] = await db
    .select()
    .from(table)
    .where(and(eq(table.workspaceId, workspaceId), eq(table.id, id)));
  if (!row) throw Errors.notFound(resource);
  return row;
}

export async function getStage(workspaceId: string, id: string) {
  const [row] = await db
    .select({ stage: schema.crmStages, pipeline: schema.crmPipelines })
    .from(schema.crmStages)
    .innerJoin(
      schema.crmPipelines,
      eq(schema.crmStages.pipelineId, schema.crmPipelines.id),
    )
    .where(
      and(
        eq(schema.crmStages.id, id),
        eq(schema.crmPipelines.workspaceId, workspaceId),
      ),
    );
  if (!row) throw Errors.notFound("Stage");
  return row;
}

export async function dealMetrics(workspaceId: string) {
  const [stats] = await db
    .select({
      open: sql<number>`COUNT(*) FILTER (WHERE ${schema.crmDeals.status} = 'open')::int`,
      won: sql<number>`COUNT(*) FILTER (WHERE ${schema.crmDeals.status} = 'won')::int`,
      lost: sql<number>`COUNT(*) FILTER (WHERE ${schema.crmDeals.status} = 'lost')::int`,
      pipelineValue: sql<string>`COALESCE(SUM(${schema.crmDeals.value}) FILTER (WHERE ${schema.crmDeals.status} = 'open'), 0)`,
      wonValue: sql<string>`COALESCE(SUM(${schema.crmDeals.value}) FILTER (WHERE ${schema.crmDeals.status} = 'won'), 0)`,
    })
    .from(schema.crmDeals)
    .where(eq(schema.crmDeals.workspaceId, workspaceId));
  return stats;
}
