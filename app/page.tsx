import { venue, schedule } from "@/lib/public";
import { dateOf } from "@/lib/calendar";
import { Home } from "./guest";
export default async function Page() {
  const date = dateOf(Date.now());
  const [p, initial] = await Promise.all([venue(), schedule(date, true)]);
  return <Home p={p} initial={initial} date={date} />;
}
