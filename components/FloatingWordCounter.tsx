"use client";

import { FileText, CheckCircle2 } from "lucide-react";

interface FloatingWordCounterProps {
  text: string;
  minWords?: number;
  className?: string;
  variant?: "floating" | "inline";
}

export default function FloatingWordCounter({
  text,
  minWords,
  className = "",
  variant = "inline",
}: FloatingWordCounterProps) {
  // Accurate English and multilingual word counting logic
  const trimmed = (text || "").trim();
  const wordCount = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
  const isSatisfied = minWords ? wordCount >= minWords : false;

  const badgeStyles = isSatisfied
    ? "bg-emerald-50 text-emerald-800 border-emerald-300"
    : minWords && wordCount > 0
    ? "bg-[#fff1ea] text-[#6d3807] border-[#ffb782]"
    : "bg-[#ede0d9]/60 text-[#52443a] border-[#d8c2b6]";

  const content = (
    <div
      className={`font-mono text-xs px-3.5 py-1.5 rounded-full shadow-2xs flex items-center gap-2 border transition-all tabular-nums ${badgeStyles} ${
        variant === "floating"
          ? "absolute bottom-3 right-3 z-10 backdrop-blur-xs"
          : ""
      } ${className}`}
    >
      {isSatisfied ? (
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
      ) : (
        <FileText className="w-3.5 h-3.5 shrink-0 opacity-80" />
      )}
      <span className="font-semibold">
        {wordCount} {wordCount === 1 ? "từ" : "từ (words)"}
      </span>
      {minWords ? (
        <span className="opacity-75 text-[11px]">
          / tối thiểu {minWords} {isSatisfied ? "✓" : ""}
        </span>
      ) : null}
    </div>
  );

  return content;
}
