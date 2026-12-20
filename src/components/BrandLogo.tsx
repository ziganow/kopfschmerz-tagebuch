"use client";

import { useI18n } from "@/lib/i18n";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg" | "xl";
  variant?: "default" | "doctor";
  className?: string;
}

const SIZE_MAP = {
  sm: { box: "w-7 h-7 rounded-lg", badge: "w-3 h-3 -bottom-0.5 -right-0.5" },
  md: { box: "w-9 h-9 rounded-xl", badge: "w-3.5 h-3.5 -bottom-0.5 -right-0.5" },
  lg: { box: "w-11 h-11 rounded-2xl", badge: "w-4 h-4 -bottom-0.5 -right-0.5" },
  xl: { box: "w-14 h-14 rounded-2xl", badge: "w-5 h-5 -bottom-1 -right-1" },
};

/**
 * Einheitliches App-Logo für Sidebar, Mobile-Header, Login & Arzt-Portal.
 * Nutzt das maßgeschneiderte App-Icon (/icon-192.png) – im Arzt-Portal mit medizinischem Kreuz-Badge.
 */
export function BrandLogo({
  size = "md",
  variant = "default",
  className = "",
}: BrandLogoProps) {
  const { tr } = useI18n();
  const s = SIZE_MAP[size];
  const isDoctor = variant === "doctor";

  return (
    <span className={`relative inline-flex shrink-0 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/icon-192.png?v=2"
        alt={tr("Kopfschmerztagebuch Logo", "Headache Diary logo")}
        width={64}
        height={64}
        className={`${s.box} object-cover ring-1 ring-white/15 shadow-sm select-none`}
      />
      {isDoctor && (
        <span
          aria-hidden="true"
          className={`absolute ${s.badge} rounded-full bg-teal-600 ring-2 ring-[var(--surface)] flex items-center justify-center`}
        >
          <svg viewBox="0 0 12 12" className="w-2/3 h-2/3" fill="none">
            <path
              d="M6 2V10M2 6H10"
              stroke="#ffffff"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        </span>
      )}
    </span>
  );
}
