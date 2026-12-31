import React from 'react';
import { Award, Home, RotateCcw } from 'lucide-react';
import { ScreenShell } from '../components/ScreenShell';
import { StatusPill } from '../components/StatusPill';
import { useGameStore } from '../store/useGameStore';

export function ResultsScreen() {
  const matchResult = useGameStore((s) => s.matchResult);
  const operator = useGameStore((s) => s.operator);
  const setMatchResult = useGameStore((s) => s.setMatchResult);
  const setRoomSnapshot = useGameStore((s) => s.setRoomSnapshot);
  const setScreen = useGameStore((s) => s.setScreen);

  if (!matchResult) {
    return (
      <ScreenShell title="Match Summary" onBack={() => setScreen('lobby')}>
        <p className="text-sm text-[#A6AB9D]">No match score saved yet.</p>
      </ScreenShell>
    );
  }

  const mvp = matchResult.players.find((p) => p.playerId === matchResult.mvpPlayerId);
  const me =
    matchResult.players.find((p) => p.playerId === operator?.id) ?? matchResult.players[0];

  const handlePlayAgain = () => {
    setMatchResult(null);
    if (matchResult.mode === 'solo') {
      setScreen('solo-setup');
    } else {
      setRoomSnapshot(null);
      setScreen('matchmaking');
    }
  };

  return (
    <ScreenShell
      title="Match Summary"
      subtitle={`${matchResult.mode.toUpperCase()} • ${matchResult.endedReason.replace('_', ' ')}`}
      size="narrow"
    >
      <div className="ow-card flex items-center justify-between rounded-xl border-[#D96B27]/40 p-4">
        <div>
          <div className="ow-section-label">
            {matchResult.waveReached ? `Wave ${matchResult.waveReached} Reached` : 'Result'}
          </div>
          <div className="mt-1 text-xl font-extrabold text-[#F2EFE8]">
            {matchResult.winnerTeam === 'draw'
              ? 'Match Complete'
              : matchResult.mode === 'tdm'
                ? `${matchResult.winnerTeam === 'cyan' ? 'Blue Team' : 'Orange Team'} Won!`
                : mvp
                  ? `Top Player: ${mvp.callsign}`
                  : 'Well Played!'}
          </div>
        </div>
        <Award className="h-9 w-9 text-[#FF6B00]" aria-hidden="true" />
      </div>

      {me && (
        <div className="grid grid-cols-3 gap-2.5">
          <div className="ow-card rounded-xl p-3.5 text-center">
            <div className="ow-section-label">Score</div>
            <div className="mt-1 font-hud text-2xl font-extrabold text-[#D96B27]">{me.score}</div>
          </div>
          <div className="ow-card rounded-xl p-3.5 text-center">
            <div className="ow-section-label">K / D</div>
            <div className="mt-1 font-hud text-2xl font-extrabold text-[#F2EFE8]">
              {me.kills}/{me.deaths}
            </div>
          </div>
          <div className="ow-card rounded-xl p-3.5 text-center">
            <div className="ow-section-label">Accuracy</div>
            <div className="mt-1 font-hud text-2xl font-extrabold text-[#FF8A3D]">
              {me.accuracyPct}%
            </div>
          </div>
        </div>
      )}

      <div className="ow-card flex flex-col gap-2 rounded-xl p-4">
        <div className="ow-section-label">Scoreboard</div>
        <div className="flex flex-col gap-2">
          {matchResult.players.map((p, idx) => (
            <div
              key={p.playerId}
              className="flex items-center justify-between rounded-lg border border-slate-400/20 bg-[#121512]/70 px-3 py-2.5 text-sm"
            >
              <div className="flex items-center gap-2">
                <span className="font-hud text-[#A6AB9D]">#{idx + 1}</span>
                <span className="font-bold text-[#F2EFE8]">{p.callsign}</span>
                {p.playerId === matchResult.mvpPlayerId && <StatusPill label="MVP" tone="danger" />}
              </div>
              <div className="flex items-center gap-3 font-hud">
                <span className="text-[#A6AB9D]">
                  {p.kills}K / {p.deaths}D
                </span>
                <span className="font-extrabold text-[#D96B27]">{p.score}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-auto grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={handlePlayAgain}
          className="ow-btn-primary flex h-12 items-center justify-center gap-2 rounded-xl text-xs tracking-[0.06em]"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Play Again</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMatchResult(null);
            setRoomSnapshot(null);
            setScreen('lobby');
          }}
          className="ow-btn-secondary flex h-12 items-center justify-center gap-2 rounded-xl text-xs tracking-[0.06em]"
        >
          <Home className="h-4 w-4 text-[#D96B27]" aria-hidden="true" />
          <span>Main Menu</span>
        </button>
      </div>
    </ScreenShell>
  );
}
