"use client";

import { ReactNode } from "react";
import { LucideIcon, Inbox } from "lucide-react";

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  actionText?: string;
  onAction?: () => void;
  actionHref?: string;
  className?: string;
  children?: ReactNode;
}

export default function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  actionText,
  onAction,
  actionHref,
  className = "",
  children,
}: EmptyStateProps) {
  return (
    <div
      className={`p-8 md:p-12 text-center rounded-2xl bg-[#fff8f5] border border-dashed border-[#d8c2b6] flex flex-col items-center justify-center max-w-xl mx-auto shadow-2xs ${className}`}
    >
      <div className="w-16 h-16 rounded-2xl bg-[#fff1ea] border border-[#ffb782] flex items-center justify-center text-[#6d3807] mb-4 shadow-2xs">
        <Icon className="w-8 h-8" />
      </div>

      <h3 className="font-headline text-lg font-bold text-[#211a16] mb-2">{title}</h3>
      <p className="text-sm text-[#52443a] leading-relaxed max-w-md mb-6">{description}</p>

      {actionText && (
        <div>
          {actionHref ? (
            <a
              href={actionHref}
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#6d3807] hover:bg-[#8a4f1e] text-white text-sm font-semibold shadow-xs hover:shadow-sm transition-all"
            >
              {actionText}
            </a>
          ) : (
            <button
              type="button"
              onClick={onAction}
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#6d3807] hover:bg-[#8a4f1e] text-white text-sm font-semibold shadow-xs hover:shadow-sm transition-all cursor-pointer"
            >
              {actionText}
            </button>
          )}
        </div>
      )}

      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
