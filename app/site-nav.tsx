import { useEffect, useRef, useState } from "react";

export function LocationPin({ size = 18 }: { size?: number }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.8"
      fill="none"
    >
      <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1116 0Z" />
      <circle cx="12" cy="10" r="2.7" />
    </svg>
  );
}

export function VenueBrand({
  ur,
  home = false,
}: {
  ur: boolean;
  home?: boolean;
}) {
  return (
    <a className="site-brand" href={home ? "#top" : "/"}>
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" rx="2" fill="var(--lime)" />
        <path
          d="M7 30 17 9h7l10 21h-7l-7-15-7 15zm10 0 3-7 4 7z"
          fill="var(--active)"
        />
      </svg>
      <span>{ur ? "اقصیٰ انڈور گیمز" : "Aqsa Indoor Games"}</span>
    </a>
  );
}

const links = [
  ["top", "Home", "ہوم"],
  ["slots", "Times & prices", "اوقات اور قیمتیں"],
  ["guide", "How to book", "بکنگ کا طریقہ"],
  ["visit", "Visit us", "رابطہ"],
] as const;

export function HomeNavigation({ ur }: { ur: boolean }) {
  const nav = useRef<HTMLElement>(null);
  const [active, setActive] = useState<string>("top");
  useEffect(() => {
    const header = nav.current?.closest("header");
    if (!header) return;
    const root = document.documentElement;
    let frame = 0;
    const update = () => {
      frame = 0;
      const offset = header.offsetHeight;
      const sections = links.slice(1).flatMap(([id]) => {
        const node = document.getElementById(id);
        return node ? [{ id, top: node.getBoundingClientRect().top }] : [];
      });
      const bottom =
        window.scrollY + window.innerHeight >= root.scrollHeight - 2;
      // Short sections can share the same final scroll position.
      const target = sections.find(
        ({ id, top }) =>
          location.hash === "#" + id &&
          top >= offset - 2 &&
          top < window.innerHeight,
      );
      const current = sections.filter(({ top }) => top <= offset + 48).at(-1);
      setActive(
        window.scrollY < 2
          ? target && (bottom || target.top <= offset + 48)
            ? target.id
            : "top"
          : bottom
            ? (target?.id ?? "visit")
            : (current?.id ?? "top"),
      );
    };
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    const resize = new ResizeObserver(() => {
      root.style.setProperty("--site-header", header.offsetHeight + "px");
      schedule();
    });
    resize.observe(header);
    resize.observe(document.body);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("hashchange", schedule);
    window.addEventListener("resize", schedule);
    return () => {
      resize.disconnect();
      cancelAnimationFrame(frame);
      root.style.removeProperty("--site-header");
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("hashchange", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);
  return (
    <nav
      ref={nav}
      className="home-nav"
      aria-label={ur ? "صفحے کے حصے" : "On this page"}
    >
      {links.map(([id, en, urdu]) => (
        <a
          key={id}
          href={"#" + id}
          aria-current={active === id ? "location" : undefined}
        >
          {ur ? urdu : en}
        </a>
      ))}
    </nav>
  );
}
