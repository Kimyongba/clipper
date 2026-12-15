import { cancelAppointmentByReference } from "@/lib/clipper/data";
import { jsonError as fail } from "@/lib/clipper/http";
import { CANCELLATION_REASON_MAX_LENGTH } from "@/lib/clipper/policy";

type CancelRouteContext = {
  params: Promise<{ reference: string }>;
};

/**
 * Cancels a booking by reference. The body is optional; `reason` is an
 * optional free-text note. Repeating the request on a cancelled booking
 * succeeds, so double clicks and retries are harmless.
 */
export async function POST(request: Request, { params }: CancelRouteContext) {
  const { reference } = await params;

  let reason: string | null = null;
  const rawBody = await request.text();
  if (rawBody.trim()) {
    let body: unknown;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return fail("Request body must be valid JSON.", 400);
    }
    if (!body || typeof body !== "object") {
      return fail("Request body must be a JSON object.", 400);
    }
    const value = (body as Record<string, unknown>).reason;
    if (value !== undefined && value !== null && typeof value !== "string") {
      return fail("reason must be a string.", 400);
    }
    const trimmed = typeof value === "string" ? value.trim() : "";
    if (trimmed.length > CANCELLATION_REASON_MAX_LENGTH) {
      return fail(
        `reason must be at most ${CANCELLATION_REASON_MAX_LENGTH} characters.`,
        400,
      );
    }
    reason = trimmed || null;
  }

  try {
    const result = await cancelAppointmentByReference(reference, reason);

    switch (result.outcome) {
      case "cancelled":
        console.info("Clipper booking cancelled", { reference });
        return Response.json({ ok: true, reference });
      case "already_cancelled":
        return Response.json({ ok: true, reference });
      case "not_found":
        return fail("Booking was not found.", 404);
      case "not_cancellable":
        return fail(`A ${result.status} booking cannot be cancelled.`, 409);
      case "too_late":
        return fail(
          "Online cancellation closes 24 hours before the visit. Please call us at 02-555-0142.",
          409,
        );
    }
  } catch (error) {
    console.error("Failed to cancel booking", error);
    return fail("We could not cancel that booking. Please try again.", 500);
  }
}
