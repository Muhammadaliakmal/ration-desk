import { asNumber, asString, handleApiError, parseBody, resultResponse } from "@/lib/api-helpers";
import { registerFamilyOnServer } from "@/lib/desk-data";

export async function POST(request: Request) {
  try {
    const body = await parseBody(request);
    const result = await registerFamilyOnServer({
      name: asString(body.name),
      cnic: asString(body.cnic),
      phone: asString(body.phone),
      area: asString(body.area),
      members: asNumber(body.members),
      income: asNumber(body.income),
    });
    return resultResponse(result);
  } catch (error) {
    return handleApiError(error);
  }
}
