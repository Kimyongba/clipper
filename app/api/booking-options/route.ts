import { getBookingOptions } from "@/lib/clipper/data";
import { jsonError } from "@/lib/clipper/http";

export async function GET() {
  try {
    return Response.json(await getBookingOptions());
  } catch (error) {
    console.error("Failed to load booking options", error);
    return jsonError("We could not load booking options.", 500);
  }
}
