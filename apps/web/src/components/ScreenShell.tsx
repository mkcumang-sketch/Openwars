import React from 'react';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

interface ScreenShellProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightSlot?: React.ReactNode;
  size?: 'narrow' | 'wide';
  children: React.ReactNode;
}

export function ScreenShell({
  title,
  subtitle,
  onBack,
  rightSlot,
  size = 'wide',
  children,
}: ScreenShellProps) {
  const operator = useGameStore((s) => s.operator);
  const socketConnected = useGameStore((s) => s.socketConnected);
  const bannerError = useGameStore((s) => s.bannerError);
  const setBannerError = useGameStore((s) => s.setBannerError);

  const widthClass = size === 'narrow' ? 'max-w-[560px]' : 'max-w-[1040px]';

  return (
    <div className="safe-top safe-bottom safe-x min-h-[100dvh] w-full text-[#F2EFE8]">
      <div className={`mx-auto flex min-h-[calc(100dvh-2rem)] w-full ${widthClass} flex-col gap-4 px-3 pb-6 sm:px-5`}>
        <header className="flex items-center justify-between gap-3 border-b border-slate-400/20 pb-3.5">
          <div className="flex min-w-0 items-center gap-3">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Go back"
                className="ow-btn-secondary flex h-11 w-11 shrink-0 items-center justify-center rounded-lg active:scale-95"
              >
                <ArrowLeft className="h-5 w-5 text-[#D96B27]" />
              </button>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-lg font-extrabold tracking-[0.04em] text-[#F2EFE8] sm:text-xl">
                {title}
              </h1>
              {subtitle && (
                <p className="truncate text-xs text-[#A6AB9D] sm:text-sm">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {operator && (
              <div className="ow-card flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs sm:text-sm">
                <span
                  className={`h-2 w-2 rounded-full ${
                    socketConnected
                      ? 'bg-[#D96B27] shadow-[0_0_8px_rgba(217,107,39,0.85)]'
                      : 'bg-[#FF6B00]'
                  }`}
                  aria-hidden="true"
                />
                <span className="max-w-[110px] truncate font-bold tracking-wide text-[#F2EFE8]">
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
            className="flex items-center justify-between gap-3 rounded-lg border border-[#FF6B00]/70 bg-[#FF6B00]/15 px-3.5 py-2.5 text-sm text-[#F2EFE8] backdrop-blur-md"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-[#FF6B00]" aria-hidden="true" />
              <span>{bannerError}</span>
            </div>
            <button
              type="button"
              onClick={() => setBannerError(null)}
              className="ow-btn-danger shrink-0 rounded-md px-2.5 py-1 text-xs"
            >
              OK
            </button>
          </div>
        )}

        <main className="flex flex-1 flex-col gap-4">{children}</main>
      </div>
    </div>
  );
}
