import { Check, Heart, Sparkles, X } from "lucide-react";
import Link from "next/link";

import { formatKstLongDate } from "@/lib/clipper/time";
import type { AppointmentDetails } from "@/lib/clipper/types";

type BookingConfirmationProps = {
  appointment: AppointmentDetails;
};

type ConfirmationDetails = {
  reference?: string | null;
  bookingReference?: string;
  startsAt?: Date | number | string | null;
  status?: string | null;
  pet?: { name?: string | null } | null;
};

const statusLabels: Record<string, string> = {
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
  pending: "Pending",
};

function formatDate(value: ConfirmationDetails["startsAt"]) {
  return formatKstLongDate(value, { withYear: false }) || "your chosen day";
}

export function BookingConfirmation({ appointment }: BookingConfirmationProps) {
  const details = appointment as unknown as ConfirmationDetails;
  const petName = details.pet?.name ?? "your pet";
  const status = statusLabels[details.status ?? ""] ?? "Booked";
  const cancelled = details.status === "cancelled";

  return (
    <section className="relative overflow-hidden rounded-2xl bg-[#0a2540] px-5 py-8 text-white shadow-[0_28px_80px_rgba(10,37,64,0.24)] sm:px-8 sm:py-10">
      <div className="relative max-w-xl">
        <div className="mb-6 flex size-12 items-center justify-center rounded-full bg-white text-[#635bff] shadow-sm">
          {cancelled ? (
            <X aria-hidden="true" className="size-6" strokeWidth={3} />
          ) : (
            <Check aria-hidden="true" className="size-6" strokeWidth={3} />
          )}
        </div>
        <p className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-[#80e9ff]">
          <Sparkles aria-hidden="true" className="size-3.5" /> {status}
        </p>
        <h1 className="max-w-lg text-4xl font-bold leading-[0.98] tracking-[-0.055em] sm:text-6xl">
          {cancelled ? `${petName}'s visit is cancelled.` : `${petName} is on the books.`}
        </h1>
        <p className="mt-5 max-w-md text-base leading-7 text-[#adbdcc] sm:text-lg">
          {cancelled
            ? `We've released your ${formatDate(details.startsAt)} slot. Book a new visit any time.`
            : <>We&apos;ll see you on {formatDate(details.startsAt)}. Your groomer will bring the good towels—and a little extra patience.</>}
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-[#d6e2ec]">
          <span className="inline-flex items-center gap-2"><Heart aria-hidden="true" className="size-4 fill-current" /> Made for good pets</span>
          <span className="font-mono text-xs tracking-[0.14em] text-[#80e9ff]">{details.reference ?? details.bookingReference ?? "CLP—"}</span>
        </div>
      </div>
    </section>
  );
}
