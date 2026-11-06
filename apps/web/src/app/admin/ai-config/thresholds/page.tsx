import { redirect } from "next/navigation";

export default function ThresholdsRedirectPage() {
  redirect("/admin/ai-config/sources");
}

