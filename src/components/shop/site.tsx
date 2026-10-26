import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { fallbackStorefront, fetchStorefront, type StorefrontContent } from "@/lib/cms";

const SiteContext = createContext<StorefrontContent>(fallbackStorefront);

export function SiteProvider({ children }: { children: ReactNode }) {
  const [site, setSite] = useState(fallbackStorefront);
  useEffect(() => {
    void fetchStorefront().then(setSite).catch(() => undefined);
  }, []);
  return <SiteContext.Provider value={site}>{children}</SiteContext.Provider>;
}

export function useSite() {
  return useContext(SiteContext);
}
