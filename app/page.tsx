import { settings } from "@/lib/db";
import { schedule } from "@/lib/public";
import { dateOf } from "@/lib/calendar";
import { Home } from "./guest";
export default async function Page() {
  const date = dateOf(Date.now());
  return (
    <Home p={await settings()} initial={await schedule(date)} date={date} />
  );
}
