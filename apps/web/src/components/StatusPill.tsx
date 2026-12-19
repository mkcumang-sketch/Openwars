import React from 'react';

interface StatusPillProps {
  label: string;
  tone?: 'solid' | 'muted' | 'outline';
}

export function StatusPill({ label, tone = 'outline' }: StatusPillProps) {
  const cls =
    tone === 'solid'
      ? 'bg-[#FFFFFF] text-[#080808] border-[#FFFFFF]'
      : tone === 'muted'
        ? 'bg-[#151515] text-[#A0A0A0] border-[#303030]'
        : 'bg-[#151515] text-[#FFFFFF] border-[#303030]';

  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-semibold tracking-wide uppercase ${cls}`}
    >
      {label}
    </span>
  );
}
