import "./style.css";
import { Shell } from "./ui";
import { cookies } from "next/headers";
export const metadata = {
  title: "Aqsa Indoor Games",
  robots: { index: false, follow: false },
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const lang = (await cookies()).get("language")?.value === "ur" ? "ur" : "en";
  return (
    <html lang={lang} dir={lang === "ur" ? "rtl" : "ltr"}>
      <body>
        <Shell initial={lang} demo={process.env.INDOOR_DEMO === "1"}>
          {children}
        </Shell>
      </body>
    </html>
  );
}
