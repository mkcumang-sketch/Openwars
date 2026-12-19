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
      <ScreenShell title="MATCH RESULTS" onBack={() => setScreen('lobby')}>
        <p className="text-sm text-[#A0A0A0]">No match summary available.</p>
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
      title="AFTER ACTION REPORT"
      subtitle={`${matchResult.mode.toUpperCase()} · ${matchResult.endedReason.replace('_', ' ').toUpperCase()}`}
    >
      <div className="ow-card flex items-center justify-between rounded-lg p-4">
        <div>
          <div className="text-xs font-semibold uppercase text-[#A0A0A0]">
            {matchResult.waveReached ? `WAVE ${matchResult.waveReached} REACHED` : 'MATCH OUTCOME'}
          </div>
          <div className="text-xl font-bold text-[#FFFFFF]">
            {matchResult.winnerTeam === 'draw'
              ? 'DRAW / COMPLETE'
              : matchResult.mode === 'tdm'
                ? `${matchResult.winnerTeam === 'cyan' ? 'TEAM ALPHA' : 'TEAM BRAVO'} VICTORY`
                : mvp
                  ? `MVP: ${mvp.callsign}`
                  : 'COMBAT COMPLETE'}
          </div>
        </div>
        <Award className="h-8 w-8 text-[#FFFFFF]" aria-hidden="true" />
      </div>

      {me && (
        <div className="grid grid-cols-3 gap-2.5">
          <div className="ow-card rounded-lg p-3 text-center">
            <div className="text-xs text-[#A0A0A0]">SCORE</div>
            <div className="mt-1 text-xl font-bold text-[#FFFFFF]">{me.score}</div>
          </div>
          <div className="ow-card rounded-lg p-3 text-center">
            <div className="text-xs text-[#A0A0A0]">K / D</div>
            <div className="mt-1 text-xl font-bold text-[#FFFFFF]">
              {me.kills}/{me.deaths}
            </div>
          </div>
          <div className="ow-card rounded-lg p-3 text-center">
            <div className="text-xs text-[#A0A0A0]">ACCURACY</div>
            <div className="mt-1 text-xl font-bold text-[#FFFFFF]">{me.accuracyPct}%</div>
          </div>
        </div>
      )}

      <div className="ow-card flex flex-col gap-2 rounded-lg p-4">
        <div className="text-sm font-bold text-[#FFFFFF]">SCOREBOARD</div>
        <div className="flex flex-col gap-2">
          {matchResult.players.map((p, idx) => (
            <div
              key={p.playerId}
              className="flex items-center justify-between rounded-md border border-[#303030] bg-[#080808] px-3 py-2 text-sm"
            >
              <div className="flex items-center gap-2">
                <span className="text-[#A0A0A0]">#{idx + 1}</span>
                <span className="font-bold text-[#FFFFFF]">{p.callsign}</span>
                {p.playerId === matchResult.mvpPlayerId && <StatusPill label="MVP" tone="solid" />}
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[#A0A0A0]">
                  {p.kills}K/{p.deaths}D
                </span>
                <span className="font-bold text-[#FFFFFF]">{p.score}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-auto grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={handlePlayAgain}
          className="ow-btn-primary flex h-12 items-center justify-center gap-2 rounded-md text-sm"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>DEPLOY AGAIN</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMatchResult(null);
            setRoomSnapshot(null);
            setScreen('lobby');
          }}
          className="ow-btn-secondary flex h-12 items-center justify-center gap-2 rounded-md text-sm"
        >
          <Home className="h-4 w-4" aria-hidden="true" />
          <span>LOBBY</span>
        </button>
      </div>
    </ScreenShell>
  );
}
