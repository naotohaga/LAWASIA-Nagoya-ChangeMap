import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import Roadmap from "./Roadmap";

export default async function RoadmapPage() {
  if (!(await getCurrentUser())) redirect("/login");
  return <Roadmap />;
}
