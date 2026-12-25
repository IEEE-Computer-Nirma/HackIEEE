import { redirect } from "next/navigation";

/** Old address. /register shows the form, or the closed page. */
export default function RegistrationAliasPage() {
  redirect("/register");
}
