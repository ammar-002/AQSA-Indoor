import "./style.css";
import "@fontsource-variable/dm-sans";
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
  const preferences = await cookies();
  const lang = preferences.get("language")?.value === "ur" ? "ur" : "en";
  const theme = preferences.get("theme")?.value === "light" ? "light" : "dark";
  return (
    <html
      lang={lang}
      dir={lang === "ur" ? "rtl" : "ltr"}
      data-theme={theme}
      data-scroll-behavior="smooth"
    >
      <body id="top">
        <Shell
          initial={lang}
          theme={theme}
          demo={process.env.INDOOR_DEMO === "1"}
        >
          {children}
        </Shell>
      </body>
    </html>
  );
}
