"use client";

import { FileText, Sparkles, Target } from "lucide-react";
import { type ReactNode, useState } from "react";
import { cn } from "@/components/ui/cn";

export interface JobCopilotTabsProps {
  matchPanel: ReactNode;
  advicePanel: ReactNode;
  coverLetterPanel: ReactNode;
  adviceBadge?: string;
}

/**
 * Sticky Obsidian 3-Tab AI Copilot Dock matching `loker-detail.html`:
 * Tabs: `Kecocokan` | `Saran AI` | `Surat Lamaran`
 */
export function JobCopilotTabs({
  matchPanel,
  advicePanel,
  coverLetterPanel,
  adviceBadge,
}: JobCopilotTabsProps) {
  const [activeTab, setActiveTab] = useState<"match" | "tips" | "cover">("match");

  const tabs = [
    { id: "match" as const, label: "Kecocokan", icon: Target },
    { id: "tips" as const, label: "Saran AI", icon: Sparkles, badge: adviceBadge },
    { id: "cover" as const, label: "Surat Lamaran", icon: FileText, badge: "0 Kr" },
  ];

  return (
    <div className="overflow-hidden rounded-[22px] border border-obsidian-700 bg-obsidian-surface shadow-proof">
      {/* Obsidian 3-Tab Switcher Header */}
      <div
        role="tablist"
        aria-label="Asisten Lamaran AI Copilot"
        className="grid grid-cols-3 gap-1 border-b border-white/12 bg-obsidian/80 p-1.5"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-[14px] px-2 text-xs font-extrabold transition-all",
                active
                  ? "bg-crimson text-white shadow-crimson"
                  : "text-white/75 hover:bg-white/10 hover:text-white",
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Panel */}
      <div className="p-4 sm:p-5">
        {activeTab === "match" ? (
          matchPanel
        ) : activeTab === "tips" ? (
          <div className="rounded-[16px] bg-surface text-ink">{advicePanel}</div>
        ) : (
          <div className="rounded-[16px] bg-surface text-ink">{coverLetterPanel}</div>
        )}
      </div>
    </div>
  );
}
