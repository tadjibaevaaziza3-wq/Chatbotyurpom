import { NextRequest } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { Errors } from "./errors";
import { verifyApiKey, type VerifiedApiKey } from "./api-keys";
import { scopeAllows, type CrmAction, type CrmResource } from "./scopes";

let limiter: Ratelimit | null = null;

function getLimiter(): Ratelimit | null {
  if (limiter) return limiter;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  limiter = new Ratelimit({
    redis: new Redis({ url, token }),
    limiter: Ratelimit.slidingWindow(120, "1 m"),
    prefix: "crm:api",
  });
  return limiter;
}

export type AuthedRequest = {
  apiKey: VerifiedApiKey;
  workspaceId: string;
};

export async function authenticate(req: NextRequest): Promise<AuthedRequest> {
  const header = req.headers.get("authorization") ?? "";
  const tokenFromHeader = header.toLowerCase().startsWith("bearer ")
    ? header.slice(7).trim()
    : header.toLowerCase().startsWith("apikey ")
      ? header.slice(7).trim()
      : "";
  const xKey = req.headers.get("x-api-key") ?? "";
  const plaintext = tokenFromHeader || xKey;
  if (!plaintext) throw Errors.unauthorized();

  const verified = await verifyApiKey(plaintext);
  if (!verified) throw Errors.unauthorized();

  const rl = getLimiter();
  if (rl) {
    const { success } = await rl.limit(verified.id);
    if (!success) throw Errors.rateLimited();
  }

  return { apiKey: verified, workspaceId: verified.workspaceId };
}

export function requireScope(
  authed: AuthedRequest,
  resource: CrmResource,
  action: CrmAction,
) {
  if (!scopeAllows(authed.apiKey.scopes, resource, action)) {
    throw Errors.forbidden(
      `API key lacks scope ${resource}:${action}`,
    );
  }
}

export type ListQuery = {
  limit: number;
  cursor?: string;
  q?: string;
  ownerId?: string;
};

export function parseListQuery(req: NextRequest): ListQuery {
  const sp = req.nextUrl.searchParams;
  const limitRaw = Number(sp.get("limit") ?? "50");
  const limit = Math.max(1, Math.min(200, Number.isFinite(limitRaw) ? limitRaw : 50));
  return {
    limit,
    cursor: sp.get("cursor") ?? undefined,
    q: sp.get("q") ?? undefined,
    ownerId: sp.get("owner_id") ?? undefined,
  };
}

export function paginate<T extends { id: string }>(
  rows: T[],
  limit: number,
): { data: T[]; nextCursor: string | null } {
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  const last = data[data.length - 1];
  return { data, nextCursor: hasMore && last ? last.id : null };
}
