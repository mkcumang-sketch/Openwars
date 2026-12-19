import React from 'react';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

interface ScreenShellProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
}

export function ScreenShell({
  title,
  subtitle,
  onBack,
  rightSlot,
  children,
}: ScreenShellProps) {
  const operator = useGameStore((s) => s.operator);
  const socketConnected = useGameStore((s) => s.socketConnected);
  const bannerError = useGameStore((s) => s.bannerError);
  const setBannerError = useGameStore((s) => s.setBannerError);

  return (
    <div className="safe-top safe-bottom safe-x min-h-[100dvh] w-full bg-[#080808] text-[#FFFFFF]">
      <div className="mx-auto flex min-h-[calc(100dvh-2rem)] w-full max-w-[540px] flex-col gap-4 px-3 pb-6">
        <header className="flex items-center justify-between gap-3 border-b border-[#303030] pb-3">
          <div className="flex min-w-0 items-center gap-3">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Go back"
                className="ow-btn-secondary flex h-11 w-11 shrink-0 items-center justify-center rounded-md transition active:scale-95"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-wide text-[#FFFFFF]">{title}</h1>
              {subtitle && <p className="truncate text-sm text-[#A0A0A0]">{subtitle}</p>}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {operator && (
              <div className="ow-card flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm">
                <span
                  className={`h-2 w-2 rounded-full ${
                    socketConnected ? 'bg-[#FFFFFF]' : 'bg-[#A0A0A0]'
                  }`}
                  aria-hidden="true"
                />
                <span className="max-w-[100px] truncate font-medium text-[#FFFFFF]">
                  {operator.callsign}
                </span>
              </div>
            )}
            {rightSlot}
          </div>
        </header>

        {bannerError && (
          <div
            role="alert"
            className="ow-card flex items-center justify-between gap-3 rounded-md border-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#FFFFFF]"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-[#FFFFFF]" aria-hidden="true" />
              <span>{bannerError}</span>
            </div>
            <button
              type="button"
              onClick={() => setBannerError(null)}
              className="ow-btn-primary shrink-0 rounded px-2.5 py-1 text-xs"
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="flex flex-1 flex-col gap-4">{children}</main>
      </div>
    </div>
  );
}
