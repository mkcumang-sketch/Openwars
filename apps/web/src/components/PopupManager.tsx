import React, { useEffect } from 'react';
import {
  AlertTriangle,
  Crosshair,
  HeartPulse,
  RefreshCw,
  Shield,
  Users,
  WifiOff,
  Zap,
} from 'lucide-react';
import { useGameStore, type PopupKind } from '../store/useGameStore';

function PopupIcon({ kind }: { kind: PopupKind }) {
  const cls =
    kind === 'headshot' || kind === 'kill' || kind === 'low-health' || kind === 'connection'
      ? 'h-3.5 w-3.5 shrink-0 text-[#FF6B00]'
      : 'h-3.5 w-3.5 shrink-0 text-[#D96B27]';
  switch (kind) {
    case 'headshot':
    case 'kill':
      return <Crosshair className={cls} aria-hidden="true" />;
    case 'health':
    case 'low-health':
      return <HeartPulse className={cls} aria-hidden="true" />;
    case 'reload':
    case 'ammo':
      return <RefreshCw className={cls} aria-hidden="true" />;
    case 'weapon':
      return <Zap className={cls} aria-hidden="true" />;
    case 'room':
      return <Users className={cls} aria-hidden="true" />;
    case 'connection':
      return <WifiOff className={cls} aria-hidden="true" />;
    case 'respawn':
      return <Shield className={cls} aria-hidden="true" />;
    default:
      return <AlertTriangle className={cls} aria-hidden="true" />;
  }
}

/**
 * Reusable non-blocking notification stack positioned near top-center/top-right
 * without interfering with the crosshair or combat controls.
 */
export function PopupManager() {
  const popups = useGameStore((s) => s.popups);
  const dismissPopup = useGameStore((s) => s.dismissPopup);
  const notificationsEnabled = useGameStore((s) => s.settings.notificationsEnabled);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (const item of popups) {
      if (item.critical) continue;
      const elapsed = Date.now() - item.createdAt;
      const remaining = Math.max(100, item.durationMs - elapsed);
      const t = setTimeout(() => {
        dismissPopup(item.id);
      }, remaining);
      timers.push(t);
    }
    return () => {
      for (const t of timers) clearTimeout(t);
    };
  }, [popups, dismissPopup]);

  const visible = popups
    .filter((p) => p.critical || notificationsEnabled)
    .slice(0, 4);

  if (visible.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Game notifications"
      className="safe-top safe-x pointer-events-none fixed left-1/2 top-14 z-40 flex w-[min(92vw,340px)] -translate-x-1/2 flex-col items-center gap-1.5 sm:left-auto sm:right-4 sm:top-16 sm:w-[300px] sm:translate-x-0 sm:items-end"
    >
      {visible.map((item) => (
        <div
          key={item.id}
          role={item.critical ? 'alert' : 'status'}
          className={`pointer-events-none flex w-fit max-w-full items-center gap-2 rounded-lg border bg-[#121512]/85 px-3 py-1.5 backdrop-blur-md shadow-[0_8px_22px_rgba(0,0,0,0.5)] transition-all duration-200 ${
            item.critical
              ? 'border-[#FF6B00]/90 shadow-[0_0_16px_rgba(255,107,0,0.28)]'
              : 'border-slate-400/25'
          }`}
          style={{ fontFamily: 'Helvetica, Arial, sans-serif' }}
        >
          <PopupIcon kind={item.kind} />
          <div className="min-w-0">
            <div className="truncate text-[11px] font-bold tracking-wide text-[#F2EFE8]">
              {item.title}
            </div>
            {item.subtitle && (
              <div className="truncate text-[10px] text-[#A6AB9D]">{item.subtitle}</div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
