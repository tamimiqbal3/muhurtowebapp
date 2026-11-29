import { redirect } from "next/navigation";

/** The planner is now MEHU BW, the floating chat on every page. */
export default function EventPlannerPage() {
  redirect("/?chat=1");
}
