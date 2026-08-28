import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "./api";
import type { Settings } from "./types";

type Ctx = {
  settings: Settings | null;
  setSettings: (s: Settings) => void;
  reload: () => void;
};

const SettingsCtx = createContext<Ctx>({
  settings: null,
  setSettings: () => undefined,
  reload: () => undefined,
});

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings | null>(null);

  const reload = () => {
    api.settings().then(setSettings).catch(() => undefined);
  };

  useEffect(() => {
    reload();
  }, []);

  useEffect(() => {
    if (settings?.restaurant_name) document.title = settings.restaurant_name;
  }, [settings?.restaurant_name]);

  return <SettingsCtx.Provider value={{ settings, setSettings, reload }}>{children}</SettingsCtx.Provider>;
}

export function useSettings() {
  return useContext(SettingsCtx);
}

export function brandName(s: Settings | null | undefined) {
  return (s?.short_name || s?.restaurant_name || "Naidu's").trim();
}

export function BrandLockup({
  variant = "public",
  dark = false,
}: {
  variant?: "public" | "staff" | "login" | "print";
  dark?: boolean;
}) {
  const { settings } = useSettings();
  const name = variant === "print" ? (settings?.restaurant_name || brandName(settings)) : brandName(settings);
  const line = settings?.brand_line?.trim();
  const logo = settings?.logo_url;
  const gold = dark ? "text-[#c9a227]" : "text-[#8b2e1f]";
  const sizes = {
    public: "h-9 w-9 sm:h-12 sm:w-12",
    staff: "h-8 w-8 sm:h-9 sm:w-9",
    login: "h-16 w-16",
    print: "h-16 w-16",
  };
  const title = {
    public: "font-display text-2xl leading-none sm:text-3xl",
    staff: "font-display text-xl leading-none text-[#c9a227]",
    login: "font-display mt-2 text-3xl leading-none",
    print: "font-sans text-xl font-bold",
  };

  return (
    <span className={`flex items-center gap-3 ${variant === "print" || variant === "login" ? "flex-col text-center" : ""}`}>
      {logo ? (
        <img src={logo} alt={name} className={`${sizes[variant]} shrink-0 rounded-full bg-white object-cover shadow-sm`} />
      ) : variant === "print" || variant === "login" ? null : (
        <span className={`${sizes[variant]} grid shrink-0 place-items-center rounded-full bg-[#c9a227] font-display text-lg text-[#1c1410]`}>
          {name.slice(0, 1)}
        </span>
      )}
      <span className={`min-w-0 ${variant === "staff" ? "truncate" : ""}`}>
        {line && variant !== "staff" && (
          <p className={`text-xs tracking-[0.35em] ${variant === "print" ? "opacity-60" : gold}`}>{line}</p>
        )}
        <span className={title[variant]}>{name}</span>
      </span>
    </span>
  );
}
