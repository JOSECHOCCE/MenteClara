import { redirect } from "next/navigation";

export default function RecuperarPasswordRedirect() {
  redirect("/forgot-password");
}
