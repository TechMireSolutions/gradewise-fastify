import type { FastifyReply, FastifyRequest } from "fastify";
import { AppError, toHttpError } from "../utils/errors.js";
import { toValidationMessage } from "./validation-message.js";

type Rejection = { statusCode: number; message?: string };

/**
 * True for requests Fastify itself turned away: failed validation, an
 * unreadable body, or the rate limit (which throws a plain object). Any other
 * error carrying a statusCode, such as an AI provider's 401, is our failure
 * and must not reach the client.
 */
function isFrameworkRejection(error: unknown): error is Rejection {
  if (!error || typeof error !== "object") return false;
  const { statusCode, code } = error as { statusCode?: unknown; code?: unknown };
  if (typeof statusCode !== "number" || statusCode < 400 || statusCode >= 500) return false;
  return !(error instanceof Error) || (typeof code === "string" && code.startsWith("FST_"));
}

/**
 * Only these fields are logged. Database and AI errors also carry query
 * parameters and request bodies, which can hold personal data; a failed query
 * even repeats them in its message, so its underlying cause is logged instead.
 */
function describeError(error: unknown): Record<string, unknown> {
  if (!(error instanceof Error)) return { message: "Non-error value thrown" };
  if ("query" in error && "params" in error) {
    return { type: "QueryError", ...(error.cause ? { cause: describeError(error.cause) } : {}) };
  }
  const { code } = error as { code?: unknown };
  return { type: error.name, message: error.message, code, stack: error.stack };
}

/** The one place where errors become responses. Routes simply let them throw. */
export function errorHandler(error: unknown, request: FastifyRequest, reply: FastifyReply) {
  if (!(error instanceof AppError) && isFrameworkRejection(error)) {
    request.log.warn({ err: error, url: request.url }, "Request rejected");
    return reply
      .code(error.statusCode)
      .send({ success: false, message: toValidationMessage(error) || error.message || "An unexpected error occurred" });
  }

  const { statusCode, message } = toHttpError(error);
  if (statusCode >= 500) {
    request.log.error(
      { error: describeError(error), route: request.routeOptions.url },
      "Request failed"
    );
  }
  return reply.code(statusCode).send({ success: false, message });
}
