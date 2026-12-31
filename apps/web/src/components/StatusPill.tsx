import React from 'react';

interface StatusPillProps {
  label: string;
  tone?: 'solid' | 'muted' | 'outline' | 'danger';
}

export function StatusPill({ label, tone = 'outline' }: StatusPillProps) {
  const cls =
    tone === 'solid'
      ? 'bg-[#D96B27] text-[#15120D] border-[#D96B27]'
      : tone === 'danger'
        ? 'bg-[#FF6B00]/20 text-[#FF8A3D] border-[#FF6B00]/60'
        : tone === 'muted'
          ? 'bg-[#1B2019] text-[#A6AB9D] border-slate-400/20'
          : 'bg-[#D96B27]/10 text-[#D96B27] border-[#D96B27]/35';

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase ${cls}`}
    >
      {label}
    </span>
  );
}
