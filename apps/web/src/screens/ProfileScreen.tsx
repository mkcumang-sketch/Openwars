import React, { useEffect, useState } from 'react';
import { LogOut, RefreshCw, Shield, Target, Trophy } from 'lucide-react';
import { ScreenShell } from '../components/ScreenShell';
import { StatusPill } from '../components/StatusPill';
import { fetchMyProfile } from '../lib/api';
import { getLevelFromXp } from '../lib/progression';
import { disconnectGameSocket } from '../lib/socket';
import { getSupabaseClient } from '../lib/supabase';
import { useGameStore } from '../store/useGameStore';

export function ProfileScreen() {
  const operator = useGameStore((s) => s.operator);
  const profile = useGameStore((s) => s.profile);
  const setProfile = useGameStore((s) => s.setProfile);
  const setOperator = useGameStore((s) => s.setOperator);
  const setScreen = useGameStore((s) => s.setScreen);
  const setBannerError = useGameStore((s) => s.setBannerError);
  const progression = useGameStore((s) => s.progression);
  const { level, progressPct } = getLevelFromXp(progression.xp);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    if (!operator) return;
    setLoading(true);
    try {
      const p = await fetchMyProfile(operator.token);
      setProfile(p);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [operator?.token]);

  const handleSignOut = async () => {
    setOperator(null);
    setProfile(null);
    useGameStore.getState().dismissPopup('conn_lost');
    disconnectGameSocket();
    sessionStorage.removeItem('lw_session');
    const sb = getSupabaseClient();
    if (sb) await sb.auth.signOut().catch(() => undefined);
    setScreen('auth');
  };

  const kd =
    profile && profile.totalDeaths > 0
      ? (profile.totalKills / profile.totalDeaths).toFixed(2)
      : (profile?.totalKills ?? 0).toFixed(2);

  return (
    <ScreenShell
      title="Your Profile"
      subtitle="Combat telemetry and match record"
      onBack={() => setScreen('lobby')}
      rightSlot={
        <button
          type="button"
          onClick={load}
          aria-label="Refresh profile"
          className="ow-btn-secondary flex h-11 w-11 items-center justify-center rounded-md"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      }
    >
      <div className="ow-card flex flex-col gap-3 rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="ow-section-label">Solo Progression</div>
            <div className="text-lg font-extrabold text-[#F2EFE8]">
              Level {level} • {progression.credits} Credits
            </div>
          </div>
          <span className="text-xs font-bold text-[#A6AB9D]">{progression.xp} XP</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-[#D96B27] transition-all"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          <div className="rounded-lg bg-[#121512]/70 p-2.5">
            <div className="text-[#A6AB9D]">Solo Kills</div>
            <div className="font-hud text-base font-extrabold text-[#F2EFE8]">{progression.totalKills}</div>
          </div>
          <div className="rounded-lg bg-[#121512]/70 p-2.5">
            <div className="text-[#A6AB9D]">Headshots</div>
            <div className="font-hud text-base font-extrabold text-[#FF8A3D]">{progression.totalHeadshots}</div>
          </div>
          <div className="rounded-lg bg-[#121512]/70 p-2.5">
            <div className="text-[#A6AB9D]">Best Wave</div>
            <div className="font-hud text-base font-extrabold text-[#F2EFE8]">W{progression.bestWave}</div>
          </div>
          <div className="rounded-lg bg-[#121512]/70 p-2.5">
            <div className="text-[#A6AB9D]">High Score</div>
            <div className="font-hud text-base font-extrabold text-[#D96B27]">{progression.highScore}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-[0.95fr_1.05fr] md:items-start">
        <div className="flex flex-col gap-3">
          <div className="ow-card flex items-center justify-between rounded-lg p-4">
            <div>
              <div className="ow-section-label">{profile?.rank ?? 'RECRUIT'}</div>
              <div className="mt-1 text-xl font-bold tracking-wide text-[#F2EFE8]">
                {profile?.callsign ?? operator?.callsign}
              </div>
              <div className="mt-2">
                <StatusPill
                  label={operator?.isGuest ? 'SESSION TOKEN' : 'ACCOUNT'}
                  tone={operator?.isGuest ? 'muted' : 'solid'}
                />
              </div>
            </div>
            <Trophy className="h-8 w-8 text-[#F2EFE8]" aria-hidden="true" />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="ow-card rounded-lg p-3.5">
              <div className="ow-section-label">TOTAL SCORE</div>
              <div className="mt-1 font-hud text-xl font-bold text-[#F2EFE8]">
                {profile?.totalScore ?? 0}
              </div>
            </div>
            <div className="ow-card rounded-lg p-3.5">
              <div className="ow-section-label">K/D RATIO</div>
              <div className="mt-1 font-hud text-xl font-bold text-[#F2EFE8]">{kd}</div>
            </div>
            <div className="ow-card rounded-lg p-3.5">
              <div className="flex items-center gap-1 ow-section-label">
                <Target className="h-3.5 w-3.5" aria-hidden="true" /> ACCURACY
              </div>
              <div className="mt-1 font-hud text-xl font-bold text-[#F2EFE8]">
                {profile?.accuracyPct ?? 0}%
              </div>
            </div>
            <div className="ow-card rounded-lg p-3.5">
              <div className="flex items-center gap-1 ow-section-label">
                <Shield className="h-3.5 w-3.5" aria-hidden="true" /> BEST SOLO WAVE
              </div>
              <div className="mt-1 font-hud text-xl font-bold text-[#F2EFE8]">
                W{profile?.bestSoloWave ?? 0}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="ow-card flex flex-col gap-2 rounded-lg p-4">
            <div className="ow-section-label">RECENT DEPLOYMENTS</div>
            {!profile || profile.recentMatches.length === 0 ? (
              <p className="py-3 text-sm text-[#A6AB9D]">
                No completed matches recorded in this session yet.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {profile.recentMatches.map((m) => (
                  <div
                    key={m.id + m.playedAt}
                    className="flex items-center justify-between rounded-lg border border-slate-400/20 bg-[#121512] px-3 py-2 text-sm"
                  >
                    <div>
                      <span className="font-bold uppercase text-[#F2EFE8]">{m.mode}</span>
                      <span className="ml-2 font-hud text-[#A6AB9D]">
                        {m.kills}K / {m.deaths}D
                      </span>
                    </div>
                    <div className="flex items-center gap-2 font-hud">
                      <span className="font-bold text-[#F2EFE8]">{m.score} PTS</span>
                      <StatusPill label={m.won ? 'WIN' : 'LOG'} tone={m.won ? 'solid' : 'muted'} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="ow-btn-secondary flex h-12 items-center justify-center gap-2 rounded-lg text-xs tracking-[0.08em]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </ScreenShell>
  );
}
