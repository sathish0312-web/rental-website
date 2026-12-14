"use client";

import type { ReactNode } from "react";
import { usePathname } from "@/i18n/navigation";

export function PublicSiteChrome({
  before,
  after,
  children,
}: {
  before: ReactNode;
  after: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");

  return (
    <>
      {!isAdmin && before}
      {children}
      {!isAdmin && after}
    </>
  );
}
