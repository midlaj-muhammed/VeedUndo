"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/theme-provider";

export default function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const Icon = theme === "light" ? Moon : Sun;

  return (
    <button type="button" onClick={toggle} className="icon-btn" aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}>
      <Icon key={theme} className="pop size-5" />
    </button>
  );
}
