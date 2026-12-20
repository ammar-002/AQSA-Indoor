import { Tracking } from "../../guest";
export default async function Page({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return <Tracking secret={(await params).token} />;
}
