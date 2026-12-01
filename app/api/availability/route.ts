import { getAvailableSlots } from "@/lib/clipper/data";
import { jsonError } from "@/lib/clipper/http";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const neighborhood = params.get("neighborhood")?.trim() ?? "";
  const packageId = params.get("packageId")?.trim() ?? "";

  if (!neighborhood || !packageId) {
    return jsonError("neighborhood and packageId are required.", 400);
  }

  try {
    const slots = await getAvailableSlots(neighborhood, packageId);

    if (!slots) {
      return jsonError("Grooming package was not found.", 404);
    }

    return Response.json({ ok: true, slots });
  } catch (error) {
    console.error("Failed to load availability", error);
    return jsonError("We could not load available times.", 500);
  }
}
