// src/app/(store)/my-orders/page.tsx
import { redirect } from "next/navigation";

export default function LegacyOrdersPage() {
  redirect("/account/orders");
}
