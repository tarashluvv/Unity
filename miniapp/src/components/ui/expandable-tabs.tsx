"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";

interface Tab {
  title: string;
  icon: LucideIcon;
  type?: never;
}

interface Separator {
  type: "separator";
  title?: never;
  icon?: never;
}

export type TabItem = Tab | Separator;

interface ExpandableTabsProps {
  tabs: TabItem[];
  className?: string;
  activeIndex?: number | null;
  onChange?: (index: number | null) => void;
}

export function ExpandableTabs({
  tabs,
  className,
  activeIndex = null,
  onChange,
}: ExpandableTabsProps) {
  const [selected, setSelected] = React.useState<number | null>(activeIndex);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => { setSelected(activeIndex); }, [activeIndex]);

  React.useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setSelected(null);
        onChange?.(null);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [onChange]);

  const handleSelect = (index: number) => {
    setSelected(index);
    onChange?.(index);
  };

  return (
    <div
      ref={ref}
      className={cn(
        "flex flex-wrap items-center gap-2 rounded-2xl border border-gray-700/60 bg-[#1c1c1e] p-1 shadow-sm",
        className
      )}
    >
      {tabs.map((tab, index) => {
        if (tab.type === "separator") {
          return <div key={`separator-${index}`} className="mx-1 h-[24px] w-[1.2px] bg-gray-700" aria-hidden="true" />;
        }
        const Icon = tab.icon;
        const isSelected = selected === index;
        return (
          <button
            key={tab.title}
            onClick={() => handleSelect(index)}
            className={cn(
              "flex items-center rounded-xl px-2 py-2 text-sm font-medium transition-all duration-300 ease-out",
              isSelected ? "bg-white/10 text-white gap-2 px-4" : "text-gray-400 hover:bg-white/5 hover:text-gray-200 gap-0"
            )}
          >
            <Icon size={20} />
            <span
              className={cn(
                "overflow-hidden whitespace-nowrap transition-all duration-300 ease-out",
                isSelected ? "max-w-40 opacity-100" : "max-w-0 opacity-0"
              )}
            >
              {tab.title}
            </span>
          </button>
        );
      })}
    </div>
  );
}
