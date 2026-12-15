"use client";

import { useId, useState } from "react";

import { CANCELLATION_REASON_MAX_LENGTH } from "@/lib/clipper/policy";

type CancelAppointmentProps = {
  reference: string;
  petName: string;
};

const CANCEL_ERROR = "We couldn’t cancel that visit. Please try again or call us.";

async function readError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: unknown };
    return typeof data.error === "string" ? data.error : CANCEL_ERROR;
  } catch {
    return CANCEL_ERROR;
  }
}

/** Two-step cancel control: the first click asks for confirmation. */
export function CancelAppointment({ reference, petName }: CancelAppointmentProps) {
  const reasonId = useId();
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  function cancelVisit() {
    setSubmitting(true);
    setError("");
    fetch(`/api/bookings/${encodeURIComponent(reference)}/cancel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: reason.trim() || null }),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(await readError(response));
        window.location.reload();
      })
      .catch((caught: unknown) => {
        setSubmitting(false);
        setError((caught as Error).message || CANCEL_ERROR);
      });
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="inline-flex items-center justify-center rounded-full border border-[#f3c4c0] px-5 py-2.5 text-sm font-bold text-[#9f3f38] transition-colors hover:bg-[#fff0ef]"
      >
        Cancel visit
      </button>
    );
  }

  return (
    <div className="w-full rounded-xl border border-[#f3c4c0] bg-[#fff8f7] p-4 sm:p-5">
      <p className="font-semibold text-[#0a2540]">Cancel {petName}&apos;s visit?</p>
      <p className="mt-1 text-sm text-[#53627a]">This can&apos;t be undone. To come back, you&apos;ll book a new visit.</p>

      <label htmlFor={reasonId} className="mt-4 block text-[11px] font-bold uppercase tracking-[0.18em] text-[#8898aa]">
        Reason (optional)
      </label>
      <textarea
        id={reasonId}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        maxLength={CANCELLATION_REASON_MAX_LENGTH}
        rows={2}
        disabled={submitting}
        className="mt-1.5 w-full resize-none rounded-lg border border-[#dbe3ef] bg-white px-3 py-2 text-sm text-[#0a2540] outline-none focus:border-[#635bff]"
      />

      {error ? (
        <p role="alert" className="mt-3 text-sm font-semibold text-[#9f3f38]">{error}</p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={cancelVisit}
          disabled={submitting}
          className="rounded-full bg-[#9f3f38] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#7f2f29] disabled:opacity-60"
        >
          {submitting ? "Cancelling…" : "Yes, cancel visit"}
        </button>
        <button
          type="button"
          onClick={() => {
            setConfirming(false);
            setError("");
          }}
          disabled={submitting}
          className="rounded-full px-5 py-2.5 text-sm font-bold text-[#53627a] transition-colors hover:text-[#0a2540] disabled:opacity-60"
        >
          Keep visit
        </button>
      </div>
    </div>
  );
}
