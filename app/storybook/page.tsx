"use client";

import React from "react";
import StorybookShell from "@/components/storybook/StorybookShell";
import SCR16_AiExamIngestionStudio from "@/components/storybook/screens/SCR16_AiExamIngestionStudio";

// Catalog of screens available in the Local Storybook Studio
const SCREENS = [
  {
    id: "scr-16",
    code: "SCR-16",
    name: "Upload Đề Thi / Bài Tập (AI Ingestion Studio)",
    role: "Teacher" as const,
    route: "/teacher/tests/create?mode=upload",
    component: SCR16_AiExamIngestionStudio,
  },
];

export default function StorybookPage() {
  return <StorybookShell screens={SCREENS} defaultScreenId="scr-16" />;
}
