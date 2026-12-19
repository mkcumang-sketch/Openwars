import React, { useEffect, useState } from 'react';
import { Award, RefreshCw } from 'lucide-react';
import { ScreenShell } from '../components/ScreenShell';
import { fetchLeaderboard } from '../lib/api';
import { useGameStore } from '../store/useGameStore';

export function LeaderboardScreen() {
  const leaderboard = useGameStore((s) => s.leaderboard);
  const setLeaderboard = useGameStore((s) => s.setLeaderboard);
  const setScreen = useGameStore((s) => s.setScreen);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetchLeaderboard();
      setLeaderboard(res.entries);
    } catch {
      // Non-fatal
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <ScreenShell
      title="GLOBAL LEADERBOARD"
      subtitle="Server-verified combat rankings"
      onBack={() => setScreen('lobby')}
      rightSlot={
        <button
          type="button"
          onClick={load}
          aria-label="Refresh leaderboard"
          className="ow-btn-secondary flex h-11 w-11 items-center justify-center rounded-md"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      }
    >
      <div className="ow-card flex flex-col gap-3 rounded-lg p-4">
        <div className="flex items-center gap-2 text-sm font-bold text-[#FFFFFF]">
          <Award className="h-4 w-4" aria-hidden="true" />
          <span>TOP OPERATORS</span>
        </div>

        {leaderboard.length === 0 ? (
          <p className="py-4 text-center text-sm text-[#A0A0A0]">
            No verified match scores recorded yet. Complete a Solo or Multiplayer match to post on
            the leaderboard.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {leaderboard.map((entry) => (
              <div
                key={entry.playerId}
                className="flex items-center justify-between rounded-md border border-[#303030] bg-[#080808] px-3 py-2.5 text-sm"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-6 font-bold text-[#A0A0A0]">#{entry.rank}</span>
                  <div>
                    <div className="font-bold text-[#FFFFFF]">{entry.callsign}</div>
                    <div className="text-xs text-[#A0A0A0]">
                      {entry.totalKills} KILLS · {entry.accuracyPct}% ACC
                    </div>
                  </div>
                </div>
                <div className="font-bold text-[#FFFFFF]">{entry.totalScore} PTS</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </ScreenShell>
  );
}
