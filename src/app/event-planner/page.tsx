import { redirect } from "next/navigation";

/** The planner is now Muhu Bee, the floating chat on every page. */
export default function EventPlannerPage() {
  redirect("/?chat=1");
}
