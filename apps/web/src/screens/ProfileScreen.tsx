import React, { useEffect, useState } from 'react';
import { LogOut, RefreshCw, Shield, Target, Trophy } from 'lucide-react';
import { ScreenShell } from '../components/ScreenShell';
import { StatusPill } from '../components/StatusPill';
import { fetchMyProfile } from '../lib/api';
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
    disconnectGameSocket();
    sessionStorage.removeItem('lw_session');
    const sb = getSupabaseClient();
    if (sb) await sb.auth.signOut().catch(() => undefined);
    setOperator(null);
    setProfile(null);
    setScreen('auth');
  };

  const kd =
    profile && profile.totalDeaths > 0
      ? (profile.totalKills / profile.totalDeaths).toFixed(2)
      : (profile?.totalKills ?? 0).toFixed(2);

  return (
    <ScreenShell
      title="OPERATOR PROFILE"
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
      <div className="ow-card flex items-center justify-between rounded-lg p-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-[#A0A0A0]">
            {profile?.rank ?? 'RECRUIT'}
          </div>
          <div className="text-xl font-bold text-[#FFFFFF]">
            {profile?.callsign ?? operator?.callsign}
          </div>
          <div className="mt-1.5">
            <StatusPill
              label={operator?.isGuest ? 'SESSION TOKEN' : 'ACCOUNT'}
              tone={operator?.isGuest ? 'muted' : 'solid'}
            />
          </div>
        </div>
        <Trophy className="h-8 w-8 text-[#FFFFFF]" aria-hidden="true" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="ow-card rounded-lg p-3.5">
          <div className="text-xs text-[#A0A0A0]">TOTAL SCORE</div>
          <div className="mt-1 text-xl font-bold text-[#FFFFFF]">{profile?.totalScore ?? 0}</div>
        </div>
        <div className="ow-card rounded-lg p-3.5">
          <div className="text-xs text-[#A0A0A0]">K/D RATIO</div>
          <div className="mt-1 text-xl font-bold text-[#FFFFFF]">{kd}</div>
        </div>
        <div className="ow-card rounded-lg p-3.5">
          <div className="flex items-center gap-1 text-xs text-[#A0A0A0]">
            <Target className="h-3.5 w-3.5" aria-hidden="true" /> ACCURACY
          </div>
          <div className="mt-1 text-xl font-bold text-[#FFFFFF]">
            {profile?.accuracyPct ?? 0}%
          </div>
        </div>
        <div className="ow-card rounded-lg p-3.5">
          <div className="flex items-center gap-1 text-xs text-[#A0A0A0]">
            <Shield className="h-3.5 w-3.5" aria-hidden="true" /> BEST SOLO WAVE
          </div>
          <div className="mt-1 text-xl font-bold text-[#FFFFFF]">
            W{profile?.bestSoloWave ?? 0}
          </div>
        </div>
      </div>

      <div className="ow-card flex flex-col gap-2 rounded-lg p-4">
        <div className="text-sm font-bold text-[#FFFFFF]">RECENT DEPLOYMENTS</div>
        {!profile || profile.recentMatches.length === 0 ? (
          <p className="py-3 text-sm text-[#A0A0A0]">
            No completed matches recorded in this session yet.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {profile.recentMatches.map((m) => (
              <div
                key={m.id + m.playedAt}
                className="flex items-center justify-between rounded-md border border-[#303030] bg-[#080808] px-3 py-2 text-sm"
              >
                <div>
                  <span className="font-bold uppercase text-[#FFFFFF]">{m.mode}</span>
                  <span className="ml-2 text-[#A0A0A0]">
                    {m.kills}K / {m.deaths}D
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#FFFFFF]">{m.score} PTS</span>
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
        className="ow-btn-secondary flex h-12 items-center justify-center gap-2 rounded-md text-sm"
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        <span>DISCONNECT OPERATOR</span>
      </button>
    </ScreenShell>
  );
}
