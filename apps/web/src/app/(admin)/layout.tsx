import type { ReactNode } from "react";
import { AppChrome } from "@/components/layout/AppChrome";

export default function AdminGroupLayout({ children }: { children: ReactNode }) {
  return (
    <AppChrome showTopBar={false} showFooter={false} showMobileDock={false}>
      {children}
    </AppChrome>
  );
}
