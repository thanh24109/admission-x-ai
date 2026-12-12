import { redirect } from "next/navigation";

/** The hardcoded handover list was replaced by the ticket queue (docs/tickets/PLAN.md). */
export default function StaffHandoversPage() {
  redirect("/staff/tickets");
}
