import { venue } from "@/lib/public";
import { schedule } from "@/lib/public";
import { dateOf } from "@/lib/calendar";
import { Book } from "../guest";
export default async function Page() {
  const date = dateOf(Date.now());
  return <Book p={await venue()} initial={await schedule(date)} date={date} />;
}
