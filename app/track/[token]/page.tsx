import { Tracking } from "../status";
export default async function Page({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return <Tracking secret={(await params).token} />;
}
