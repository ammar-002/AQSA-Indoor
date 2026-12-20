import { settings } from "@/lib/db";
import { schedule } from "@/lib/public";
import { dateOf } from "@/lib/calendar";
import { Book } from "../guest";
export default async function Page() {
  const date = dateOf(Date.now());
  return (
    <Book p={await settings()} initial={await schedule(date)} date={date} />
  );
}
