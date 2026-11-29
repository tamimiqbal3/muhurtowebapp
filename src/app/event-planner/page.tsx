import { redirect } from "next/navigation";

/** The planner is now Mehu Bee, the floating chat on every page. */
export default function EventPlannerPage() {
  redirect("/?chat=1");
}
