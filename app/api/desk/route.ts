import { loadDeskSnapshot } from "@/lib/desk-data";
import { handleApiError } from "@/lib/api-helpers";
import { requireStaff } from "@/lib/supabase/server";

export async function GET() {
  try {
    const session = await requireStaff();
    const data = await loadDeskSnapshot();
    return Response.json({ data, role: session.role, email: session.email });
  } catch (error) {
    return handleApiError(error);
  }
}
