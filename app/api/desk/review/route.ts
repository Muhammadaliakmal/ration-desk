import { asString, handleApiError, parseBody, resultResponse } from "@/lib/api-helpers";
import { setReviewStatusOnServer } from "@/lib/desk-data";

export async function POST(request: Request) {
  try {
    const body = await parseBody(request);
    const result = await setReviewStatusOnServer(asString(body.cnic), asString(body.status));
    return resultResponse(result);
  } catch (error) {
    return handleApiError(error);
  }
}
