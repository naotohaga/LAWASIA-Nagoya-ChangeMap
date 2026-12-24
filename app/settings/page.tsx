import { redirect } from "next/navigation";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import ModeSettings from "./ModeSettings";

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return <ModeSettings admin={isAdmin(user)} />;
}
