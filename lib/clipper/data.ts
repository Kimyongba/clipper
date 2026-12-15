import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  lt,
  ne,
  sql,
} from "drizzle-orm";

import {
  appointments,
  groomerSchedules,
  groomerServiceAreas,
  groomers,
  groomingPackages,
} from "@/db/schema";

import { getDatabase } from "./db";
import { CANCELLABLE_STATUS } from "./policy";
import {
  BOOKING_LEAD_TIME_MS,
  CANCELLATION_CUTOFF_MS,
  DAY_MS,
  SLOT_INTERVAL_MS,
  kstDateTime,
  kstParts,
  visitEndsAt,
} from "./time";
import type {
  AppointmentDetails,
  AvailableSlot,
  BookingOption,
  GroomingPackage,
} from "./types";

/** How many KST calendar days, starting today, slot listing covers. */
const SLOT_WINDOW_DAYS = 7;

export async function getBookingOptions(): Promise<BookingOption> {
  const db = getDatabase();

  const [packageRows, neighborhoodRows] = await Promise.all([
    db.select().from(groomingPackages),
    db
      .selectDistinct({ neighborhood: groomerServiceAreas.neighborhood })
      .from(groomerServiceAreas),
  ]);

  return {
    packages: packageRows,
    neighborhoods: neighborhoodRows.map((row) => row.neighborhood).sort(),
  };
}

export async function getPackageById(
  packageId: string,
): Promise<GroomingPackage | null> {
  const db = getDatabase();
  const [row] = await db
    .select()
    .from(groomingPackages)
    .where(eq(groomingPackages.id, packageId))
    .limit(1);
  return row ?? null;
}

// ---------------------------------------------------------------------------
// Appointments
// ---------------------------------------------------------------------------

type AppointmentRow = {
  appointment: typeof appointments.$inferSelect;
  groomer: typeof groomers.$inferSelect | null;
  groomingPackage: GroomingPackage;
};

function toAppointmentDetails(row: AppointmentRow): AppointmentDetails {
  return {
    ...row.appointment,
    reference: row.appointment.bookingReference,
    pet: { name: row.appointment.petName, breed: row.appointment.petBreed },
    groomer: row.groomer,
    package: row.groomingPackage,
    startsAt: row.appointment.startsAt.toISOString(),
    endsAt: row.appointment.endsAt.toISOString(),
    cancelledAt: row.appointment.cancelledAt?.toISOString() ?? null,
    createdAt: row.appointment.createdAt.toISOString(),
    updatedAt: row.appointment.updatedAt.toISOString(),
  };
}

function selectAppointmentDetails() {
  return getDatabase()
    .select({
      appointment: appointments,
      groomer: groomers,
      groomingPackage: groomingPackages,
    })
    .from(appointments)
    .leftJoin(groomers, eq(appointments.groomerId, groomers.id))
    .innerJoin(
      groomingPackages,
      eq(appointments.packageId, groomingPackages.id),
    );
}

export async function getAppointmentByReference(
  reference: string,
): Promise<AppointmentDetails | null> {
  const rows = await selectAppointmentDetails()
    .where(eq(appointments.bookingReference, reference))
    .limit(1);

  return rows[0] ? toAppointmentDetails(rows[0]) : null;
}

export async function getAppointments(): Promise<AppointmentDetails[]> {
  const rows = await selectAppointmentDetails().orderBy(
    desc(appointments.startsAt),
  );

  return rows.map(toAppointmentDetails);
}

export type NewAppointment = {
  id: string;
  bookingReference: string;
  petName: string;
  petBreed: string;
  groomerId: string;
  packageId: string;
  address: string;
  neighborhood: string;
  startsAt: Date;
  endsAt: Date;
  priceCents: number;
};

/**
 * Inserts a confirmed appointment only if the groomer still has no
 * overlapping, non-cancelled appointment. The availability check and the
 * insert run as one statement, so two concurrent requests cannot both
 * claim the same groomer and time.
 *
 * Returns `false` when the groomer was taken in the meantime. A duplicate
 * booking reference surfaces as a thrown UNIQUE constraint error.
 */
export async function insertAppointmentIfGroomerFree(
  input: NewAppointment,
): Promise<boolean> {
  const db = getDatabase();
  const now = Date.now();
  const startsAt = input.startsAt.getTime();
  const endsAt = input.endsAt.getTime();

  const result = await db.run(sql`
    INSERT INTO appointments (
      id, booking_reference, pet_name, pet_breed, groomer_id, package_id,
      address, neighborhood, starts_at, ends_at, status, price_cents, notes,
      created_at, updated_at
    )
    SELECT
      ${input.id}, ${input.bookingReference}, ${input.petName}, ${input.petBreed},
      ${input.groomerId}, ${input.packageId}, ${input.address}, ${input.neighborhood},
      ${startsAt}, ${endsAt}, 'confirmed', ${input.priceCents}, NULL,
      ${now}, ${now}
    WHERE NOT EXISTS (
      SELECT 1 FROM appointments
      WHERE groomer_id = ${input.groomerId}
        AND status != 'cancelled'
        AND starts_at < ${endsAt}
        AND ends_at > ${startsAt}
    )
  `);

  return result.meta.changes > 0;
}

export type CancelAppointmentResult =
  | { outcome: "cancelled" }
  | { outcome: "already_cancelled" }
  | { outcome: "not_found" }
  | { outcome: "not_cancellable"; status: string }
  | { outcome: "too_late" };

/**
 * Cancels a confirmed appointment that starts at least
 * `CANCELLATION_CUTOFF_MS` from now. The status and cutoff checks run in the
 * same UPDATE, so a request that races the cutoff or another status change
 * cannot cancel a visit it should not. When nothing changed, the row is read
 * back to report why; an already-cancelled visit is reported separately so
 * callers can treat a repeated request as success.
 */
export async function cancelAppointmentByReference(
  reference: string,
  reason: string | null,
): Promise<CancelAppointmentResult> {
  const db = getDatabase();
  const now = Date.now();
  const latestCancellableStart = now + CANCELLATION_CUTOFF_MS;

  const result = await db.run(sql`
    UPDATE appointments
    SET status = 'cancelled',
        cancelled_at = ${now},
        cancellation_reason = ${reason},
        updated_at = ${now}
    WHERE booking_reference = ${reference}
      AND status = ${CANCELLABLE_STATUS}
      AND starts_at >= ${latestCancellableStart}
  `);
  if (result.meta.changes > 0) return { outcome: "cancelled" };

  const [row] = await db
    .select({ status: appointments.status })
    .from(appointments)
    .where(eq(appointments.bookingReference, reference))
    .limit(1);

  if (!row) return { outcome: "not_found" };
  if (row.status === "cancelled") return { outcome: "already_cancelled" };
  if (row.status !== CANCELLABLE_STATUS) {
    return { outcome: "not_cancellable", status: row.status };
  }
  return { outcome: "too_late" };
}

// ---------------------------------------------------------------------------
// Groomer availability
//
// Schedules are stored as KST weekday + "HH:MM" wall-clock times, so every
// comparison goes through `kstParts`. Assignment (`findAvailableGroomer`) and
// slot listing (`getAvailableSlots`) share `pickFreeGroomer` so they agree.
// ---------------------------------------------------------------------------

type ScheduleRow = {
  groomerId: string;
  weekday: number;
  startTime: string;
  endTime: string;
};

type BusyRow = {
  groomerId: string | null;
  startsAt: Date;
  endsAt: Date;
};

type GroomerAvailability = {
  /** Candidate groomers in stable assignment order. */
  groomerIds: string[];
  schedules: ScheduleRow[];
  busy: BusyRow[];
};

/**
 * Loads schedules and overlapping appointments for groomers serving
 * `neighborhood`. Pass `weekday` to load only that KST weekday's schedules,
 * which also skips the appointment query when nobody works that day.
 */
async function loadGroomerAvailability(
  neighborhood: string,
  rangeStart: Date,
  rangeEnd: Date,
  weekday?: number,
): Promise<GroomerAvailability> {
  const db = getDatabase();
  const schedules = await db
    .select({
      groomerId: groomers.id,
      weekday: groomerSchedules.weekday,
      startTime: groomerSchedules.startTime,
      endTime: groomerSchedules.endTime,
    })
    .from(groomers)
    .innerJoin(
      groomerServiceAreas,
      eq(groomerServiceAreas.groomerId, groomers.id),
    )
    .innerJoin(groomerSchedules, eq(groomerSchedules.groomerId, groomers.id))
    .where(
      and(
        eq(groomers.active, true),
        eq(groomerServiceAreas.neighborhood, neighborhood),
        eq(groomerSchedules.available, true),
        weekday === undefined
          ? undefined
          : eq(groomerSchedules.weekday, weekday),
      ),
    )
    .orderBy(asc(groomers.id));

  const groomerIds = [...new Set(schedules.map((row) => row.groomerId))];
  if (groomerIds.length === 0) return { groomerIds, schedules, busy: [] };

  const busy = await db
    .select({
      groomerId: appointments.groomerId,
      startsAt: appointments.startsAt,
      endsAt: appointments.endsAt,
    })
    .from(appointments)
    .where(
      and(
        inArray(appointments.groomerId, groomerIds),
        lt(appointments.startsAt, rangeEnd),
        gt(appointments.endsAt, rangeStart),
        ne(appointments.status, "cancelled"),
      ),
    );

  return { groomerIds, schedules, busy };
}

function pickFreeGroomer(
  { groomerIds, schedules, busy }: GroomerAvailability,
  startsAt: Date,
  endsAt: Date,
): string | null {
  const start = kstParts(startsAt);
  const end = kstParts(endsAt);
  // Visits must start and finish on the same KST day.
  if (start.dateKey !== end.dateKey) return null;

  for (const groomerId of groomerIds) {
    const worksThen = schedules.some(
      (schedule) =>
        schedule.groomerId === groomerId &&
        schedule.weekday === start.weekday &&
        schedule.startTime <= start.time &&
        schedule.endTime >= end.time,
    );
    if (!worksThen) continue;

    const isBooked = busy.some(
      (appointment) =>
        appointment.groomerId === groomerId &&
        appointment.startsAt < endsAt &&
        appointment.endsAt > startsAt,
    );
    if (!isBooked) return groomerId;
  }

  return null;
}

export async function findAvailableGroomer(
  neighborhood: string,
  startsAt: Date,
  endsAt: Date,
): Promise<string | null> {
  const availability = await loadGroomerAvailability(
    neighborhood,
    startsAt,
    endsAt,
    kstParts(startsAt).weekday,
  );
  return pickFreeGroomer(availability, startsAt, endsAt);
}

/**
 * Lists start times, on the slot grid, over the next `SLOT_WINDOW_DAYS` KST
 * calendar days (starting today) where at least one groomer serving
 * `neighborhood` can fit the package. Returns `null` if the package does not
 * exist.
 */
export async function getAvailableSlots(
  neighborhood: string,
  packageId: string,
): Promise<AvailableSlot[] | null> {
  const now = Date.now();
  const rangeStart = kstDateTime(kstParts(new Date(now)).dateKey, "00:00");
  const rangeEnd = new Date(rangeStart.getTime() + SLOT_WINDOW_DAYS * DAY_MS);

  const [groomingPackage, availability] = await Promise.all([
    getPackageById(packageId),
    loadGroomerAvailability(neighborhood, rangeStart, rangeEnd),
  ]);
  if (!groomingPackage) return null;

  // First grid-aligned start that respects the booking lead time.
  const earliestStart =
    Math.ceil((now + BOOKING_LEAD_TIME_MS) / SLOT_INTERVAL_MS) *
    SLOT_INTERVAL_MS;
  const slots: AvailableSlot[] = [];

  for (
    let t = Math.max(rangeStart.getTime(), earliestStart);
    t < rangeEnd.getTime();
    t += SLOT_INTERVAL_MS
  ) {
    const startsAt = new Date(t);
    const endsAt = visitEndsAt(startsAt, groomingPackage.durationMinutes);
    if (pickFreeGroomer(availability, startsAt, endsAt)) {
      slots.push({ startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() });
    }
  }

  return slots;
}
