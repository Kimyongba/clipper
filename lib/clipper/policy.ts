/**
 * Customer self-service rules. Safe to import from both server and client
 * code; the server re-applies the same rule inside the cancel statement.
 */
import { CANCELLATION_CUTOFF_MS } from "./time";

/** Only confirmed visits can be cancelled by the customer. */
export const CANCELLABLE_STATUS = "confirmed";

/** Most characters kept from an optional cancellation reason. */
export const CANCELLATION_REASON_MAX_LENGTH = 500;

/**
 * True while a customer can still cancel online: the visit is confirmed and
 * starts at least `CANCELLATION_CUTOFF_MS` after `now`.
 */
export function canCustomerCancel(
  appointment: { status: string; startsAt: string | Date },
  now: number = Date.now(),
): boolean {
  return (
    appointment.status === CANCELLABLE_STATUS &&
    new Date(appointment.startsAt).getTime() >= now + CANCELLATION_CUTOFF_MS
  );
}
