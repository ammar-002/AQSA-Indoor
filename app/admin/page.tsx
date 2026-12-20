import { auth } from "@/auth";
import { dateOf } from "@/lib/calendar";
import { Admin } from "./console";
export const metadata = { manifest: "/admin.webmanifest" };
export default async function Page() {
  return <Admin signed={!!(await auth())?.user} today={dateOf(Date.now())} />;
}
