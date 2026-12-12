import { asString, handleApiError, parseBody, resultResponse } from "@/lib/api-helpers";
import { distributeOnServer } from "@/lib/desk-data";

export async function POST(request: Request) {
  try {
    const body = await parseBody(request);
    const result = await distributeOnServer(asString(body.cnic), asString(body.date));
    return resultResponse(result);
  } catch (error) {
    return handleApiError(error);
  }
}
