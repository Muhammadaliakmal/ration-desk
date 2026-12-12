import { asNumber, asString, handleApiError, parseBody, resultResponse } from "@/lib/api-helpers";
import { addStockOnServer } from "@/lib/desk-data";

export async function POST(request: Request) {
  try {
    const body = await parseBody(request);
    const result = await addStockOnServer(asString(body.item), asNumber(body.quantity));
    return resultResponse(result);
  } catch (error) {
    return handleApiError(error);
  }
}
