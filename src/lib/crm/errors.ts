import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const Errors = {
  unauthorized: (msg = "Missing or invalid API key") =>
    new ApiError(401, "unauthorized", msg),
  forbidden: (msg = "Insufficient scope") =>
    new ApiError(403, "forbidden", msg),
  notFound: (resource: string) =>
    new ApiError(404, "not_found", `${resource} not found`),
  conflict: (msg: string) => new ApiError(409, "conflict", msg),
  badRequest: (msg: string, details?: unknown) =>
    new ApiError(400, "bad_request", msg, details),
  rateLimited: () => new ApiError(429, "rate_limited", "Too many requests"),
};

export function errorResponse(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    return NextResponse.json(
      {
        error: { code: err.code, message: err.message, details: err.details },
      },
      { status: err.status },
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: "validation_error",
          message: "Request body failed validation",
          details: err.flatten(),
        },
      },
      { status: 400 },
    );
  }
  // eslint-disable-next-line no-console
  console.error("[crm api] unhandled", err);
  return NextResponse.json(
    { error: { code: "internal_error", message: "Internal server error" } },
    { status: 500 },
  );
}
