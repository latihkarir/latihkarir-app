import { connection } from "next/server";
import type { ReactNode } from "react";
import { Footer } from "@/components/ui/Footer";
import { Masthead } from "@/components/ui/Masthead";
import { MobileBottomDock } from "@/components/ui/MobileBottomDock";
import { TopAnnouncementBar } from "@/components/ui/TopAnnouncementBar";
import { getAuthSessionContext } from "@/lib/auth";
import { getCachedCreditBalanceForUser } from "@/lib/server/request-cache";

export interface AppChromeProps {
  children: ReactNode;
  showTopBar?: boolean;
  showFooter?: boolean;
  showMobileDock?: boolean;
}

export async function AppChrome({
  children,
  showTopBar = true,
  showFooter = true,
  showMobileDock = true,
}: AppChromeProps) {
  await connection();
  const session = await getAuthSessionContext().catch(() => null);
  const creditBalance = session?.isVerified
    ? await getCachedCreditBalanceForUser(session.userId).catch(() => null)
    : null;

  return (
    <div className="flex min-h-screen flex-col">
      {showTopBar ? <TopAnnouncementBar session={session} /> : null}
      <Masthead session={session} creditBalance={creditBalance} />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      {showFooter ? <Footer session={session} /> : null}
      {showMobileDock ? <MobileBottomDock session={session} creditBalance={creditBalance} /> : null}
    </div>
  );
}
