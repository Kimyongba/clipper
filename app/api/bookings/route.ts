import {
  findAvailableGroomer,
  getPackageById,
  insertAppointmentIfGroomerFree,
} from "@/lib/clipper/data";
import { jsonError as fail } from "@/lib/clipper/http";
import {
  BOOKING_LEAD_TIME_MS,
  isOnSlotGrid,
  visitEndsAt,
} from "@/lib/clipper/time";

const REQUIRED_FIELDS = [
  "petName",
  "petBreed",
  "packageId",
  "neighborhood",
  "address",
  "startsAt",
] as const;

type RequiredField = (typeof REQUIRED_FIELDS)[number];

const MAX_ATTEMPTS = 3;
// No 0/O or 1/I, so references are easy to read back over the phone.
const REFERENCE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateBookingReference(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  const code = Array.from(
    bytes,
    (byte) => REFERENCE_ALPHABET[byte % REFERENCE_ALPHABET.length],
  ).join("");
  return `CLP-${code}`;
}

function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Error && /UNIQUE constraint failed/i.test(error.message);
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;

  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object") throw new Error("not an object");
    body = parsed as Record<string, unknown>;
  } catch {
    return fail("Request body must be a valid JSON object.", 400);
  }

  const input = {} as Record<RequiredField, string>;
  const missingFields: RequiredField[] = [];
  for (const field of REQUIRED_FIELDS) {
    const value = body[field];
    const trimmed = typeof value === "string" ? value.trim() : "";
    if (!trimmed) missingFields.push(field);
    input[field] = trimmed;
  }

  if (missingFields.length > 0) {
    return fail(`Missing required fields: ${missingFields.join(", ")}.`, 400);
  }

  const startsAt = new Date(input.startsAt);
  if (Number.isNaN(startsAt.getTime())) {
    return fail("startsAt must be a valid date.", 400);
  }
  if (!isOnSlotGrid(startsAt)) {
    return fail("startsAt must be on a 30-minute boundary.", 400);
  }
  if (startsAt.getTime() < Date.now() + BOOKING_LEAD_TIME_MS) {
    return fail("That time is too soon. Please choose a later slot.", 400);
  }

  try {
    const groomingPackage = await getPackageById(input.packageId);
    if (!groomingPackage) {
      return fail("Grooming package was not found.", 404);
    }

    const endsAt = visitEndsAt(startsAt, groomingPackage.durationMinutes);

    // Retry when another request takes the groomer between the lookup and
    // the insert, or (very rarely) when the reference is already taken.
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const groomerId = await findAvailableGroomer(
        input.neighborhood,
        startsAt,
        endsAt,
      );

      if (!groomerId) {
        return fail(
          "No groomer is available for that neighborhood and time.",
          409,
        );
      }

      const bookingReference = generateBookingReference();

      try {
        const inserted = await insertAppointmentIfGroomerFree({
          id: `apt_${crypto.randomUUID()}`,
          bookingReference,
          petName: input.petName,
          petBreed: input.petBreed,
          groomerId,
          packageId: groomingPackage.id,
          address: input.address,
          neighborhood: input.neighborhood,
          startsAt,
          endsAt,
          priceCents: groomingPackage.priceCents,
        });

        if (inserted) {
          console.info("Clipper booking created", { bookingReference });
          return Response.json({ ok: true, reference: bookingReference });
        }
      } catch (error) {
        if (!isUniqueConstraintError(error)) throw error;
      }
    }

    return fail(
      "That time was just booked. Please choose another slot.",
      409,
    );
  } catch (error) {
    console.error("Failed to create booking", error);
    return fail("We could not save that booking. Please try again.", 500);
  }
}
