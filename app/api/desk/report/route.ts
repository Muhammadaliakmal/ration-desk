import { handleApiError } from "@/lib/api-helpers";
import { getReportOnServer } from "@/lib/desk-data";

export async function GET(request: Request) {
  try {
    const month = new URL(request.url).searchParams.get("month") ?? "";
    const report = await getReportOnServer(month);
    return Response.json(report);
  } catch (error) {
    return handleApiError(error);
  }
}
