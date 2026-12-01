/** The JSON error shape every Clipper API route returns. */
export function jsonError(error: string, status: number) {
  return Response.json({ ok: false, error }, { status });
}
