import { isSecureMode } from "@/lib/clerk/config";
import ClerkLogin from "./clerk-login";
import PreviewLogin from "./preview-login";

export default function LoginPage() {
  return isSecureMode() ? <ClerkLogin /> : <PreviewLogin />;
}
