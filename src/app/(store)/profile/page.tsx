// src/app/(store)/profile/page.tsx
import { redirect } from "next/navigation";

export default function LegacyProfilePage() {
  redirect("/account/profile");
}
