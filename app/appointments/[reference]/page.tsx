import { ArrowLeft, ArrowUpRight, Phone } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AppointmentCard } from "@/components/clipper/appointment-card";
import { BookingConfirmation } from "@/components/clipper/booking-confirmation";
import { CancelAppointment } from "@/components/clipper/cancel-appointment";
import { getAppointmentByReference } from "@/lib/clipper/data";
import { canCustomerCancel } from "@/lib/clipper/policy";
import { formatKstDateTime } from "@/lib/clipper/time";
import type { AppointmentDetails } from "@/lib/clipper/types";

type AppointmentPageProps = {
  params: Promise<{ reference: string }>;
};

export const dynamic = "force-dynamic";

function helpCopy(appointment: AppointmentDetails, canCancel: boolean) {
  if (appointment.status === "cancelled") {
    const when = formatKstDateTime(appointment.cancelledAt);
    return {
      title: "This visit was cancelled.",
      body: when
        ? `Cancelled ${when} KST. Questions? Give us a call.`
        : "Questions? Give us a call.",
    };
  }
  if (canCancel) {
    return {
      title: "Plans changed?",
      body: "You can cancel online until 24 hours before your visit. For anything else, give us a call.",
    };
  }
  if (appointment.status === "confirmed" && new Date(appointment.startsAt).getTime() > Date.now()) {
    return {
      title: "Need to change something?",
      body: "Your visit is less than 24 hours away, so please call our tiny team and we'll take care of it.",
    };
  }
  return {
    title: "Need to change something?",
    body: "Give our tiny team a call and we'll take care of it.",
  };
}

export default async function AppointmentPage({ params }: AppointmentPageProps) {
  const { reference } = await params;
  const appointment = await getAppointmentByReference(reference);

  if (!appointment) {
    notFound();
  }

  const canCancel = canCustomerCancel(appointment);
  const help = helpCopy(appointment, canCancel);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#f7f9fc] text-[#0a2540]">
      <div aria-hidden="true" className="absolute -right-[28rem] -top-[35rem] h-[62rem] w-[62rem] rotate-[24deg] bg-[linear-gradient(135deg,#ffdb80,#ff8f70_28%,#d783ff_52%,#7a73ff_74%,#68d5ff)] opacity-55 blur-[3px]" />
      <div className="mx-auto max-w-6xl px-5 pb-16 sm:px-8 lg:px-12">
        <header className="relative flex items-center justify-between py-6 sm:py-8">
          <Link href="/" className="text-2xl font-black tracking-[-0.07em] text-[#0a2540]">clipper</Link>
          <Link href="/#book-prism" className="inline-flex items-center gap-2 rounded-full bg-[#635bff] px-5 py-2.5 text-sm font-bold !text-white transition-colors hover:bg-[#0a2540]">
            Book another visit <ArrowUpRight aria-hidden="true" className="size-4" />
          </Link>
        </header>

        <div className="relative mx-auto max-w-4xl pt-8 sm:pt-14">
          <Link href="/appointments" className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-[#53627a] transition-colors hover:text-[#635bff]">
            <ArrowLeft aria-hidden="true" className="size-4" /> All appointments
          </Link>
          <BookingConfirmation appointment={appointment} />

          <div className="mt-7">
            <AppointmentCard appointment={appointment} />
          </div>

          <div className="mt-8 rounded-2xl border border-[#dbe3ef] bg-white px-5 py-5 text-sm text-[#53627a] sm:px-7">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold text-[#0a2540]">{help.title}</p>
                <p className="mt-1">{help.body}</p>
                {appointment.status === "cancelled" ? (
                  <p className="mt-3 whitespace-pre-line break-words rounded-lg bg-[#fff0ef] px-3 py-2 text-[#9f3f38]">
                    <span className="font-semibold">Reason: </span>
                    {appointment.cancellationReason ?? "No reason given."}
                  </p>
                ) : null}
              </div>
              <a href="tel:+8225550142" className="inline-flex shrink-0 items-center gap-2 font-bold text-[#635bff] hover:text-[#0a2540]">
                <Phone aria-hidden="true" className="size-4" /> 02-555-0142
              </a>
            </div>
            {canCancel ? (
              <div className="mt-4 border-t border-[#e6ebf1] pt-4">
                <CancelAppointment reference={appointment.reference} petName={appointment.pet.name} />
              </div>
            ) : null}
          </div>
        </div>

        <footer className="relative mx-auto mt-16 flex max-w-4xl flex-col gap-2 border-t border-[#dbe3ef] pt-5 text-xs text-[#8898aa] sm:flex-row sm:items-center sm:justify-between">
          <span>Clipper · Seoul, Korea</span>
          <span>Thoughtful grooming, right at home.</span>
        </footer>
      </div>
    </main>
  );
}
