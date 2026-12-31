import type {
  GameMode,
  LeaderboardEntry,
  MatchResultSummary,
  PlayerProfile,
} from '@lightwars/shared';
import { getSupabaseAdmin } from './auth.js';

interface MemoryProfileRecord {
  id: string;
  callsign: string;
  isGuest: boolean;
  totalKills: number;
  totalDeaths: number;
  totalMatches: number;
  totalWins: number;
  totalScore: number;
  totalShotsFired: number;
  totalShotsHit: number;
  bestSoloWave: number;
  recentMatches: PlayerProfile['recentMatches'];
}

function computeRank(score: number): string {
  if (score >= 15000) return 'APEX PHANTOM';
  if (score >= 8000) return 'VANGUARD PRIME';
  if (score >= 4000) return 'STRIKE CAPTAIN';
  if (score >= 1500) return 'SECTOR LANCER';
  return 'RECRUIT';
}

const MAX_MEMORY_PROFILES = 2000;

export class PersistenceService {
  private readonly memoryProfiles = new Map<string, MemoryProfileRecord>();

  private getOrCreateMemoryProfile(id: string, callsign: string, isGuest: boolean): MemoryProfileRecord {
    let rec = this.memoryProfiles.get(id);
    if (!rec) {
      if (this.memoryProfiles.size >= MAX_MEMORY_PROFILES) {
        // Evict oldest ephemeral guest entry first; otherwise evict oldest inserted entry
        let evictKey: string | undefined;
        for (const [key, val] of this.memoryProfiles) {
          if (val.isGuest) {
            evictKey = key;
            break;
          }
        }
        if (!evictKey) {
          evictKey = this.memoryProfiles.keys().next().value;
        }
        if (evictKey) {
          this.memoryProfiles.delete(evictKey);
        }
      }
      rec = {
        id,
        callsign,
        isGuest,
        totalKills: 0,
        totalDeaths: 0,
        totalMatches: 0,
        totalWins: 0,
        totalScore: 0,
        totalShotsFired: 0,
        totalShotsHit: 0,
        bestSoloWave: 0,
        recentMatches: [],
      };
      this.memoryProfiles.set(id, rec);
    } else if (callsign && rec.callsign !== callsign) {
      rec.callsign = callsign;
    }
    return rec;
  }

  async ensureProfile(id: string, callsign: string, isGuest: boolean): Promise<void> {
    this.getOrCreateMemoryProfile(id, callsign, isGuest);
    const isEphemeralGuest = isGuest || id.startsWith('op_');
    const admin = getSupabaseAdmin();
    if (!admin || isEphemeralGuest) return;

    try {
      await admin.from('profiles').upsert(
        {
          id,
          callsign,
        },
        { onConflict: 'id' }
      );
    } catch {
      // Never fail auth if Supabase profile sync is unavailable
    }
  }

  async recordMatchResult(summary: MatchResultSummary): Promise<void> {
    const admin = getSupabaseAdmin();

    for (const p of summary.players) {
      const won =
        summary.winnerTeam !== 'draw' &&
        ((summary.mode === 'tdm' && p.team === summary.winnerTeam) ||
          (summary.mode === 'ffa' && summary.mvpPlayerId === p.playerId));

      const mem = this.getOrCreateMemoryProfile(
        p.playerId,
        p.callsign,
        p.playerId.startsWith('op_')
      );
      mem.totalKills += p.kills;
      mem.totalDeaths += p.deaths;
      mem.totalMatches += 1;
      if (won) mem.totalWins += 1;
      mem.totalScore += p.score;
      mem.totalShotsFired += p.shotsFired;
      mem.totalShotsHit += p.shotsHit;
      if (summary.waveReached && summary.waveReached > mem.bestSoloWave) {
        mem.bestSoloWave = summary.waveReached;
      }
      mem.recentMatches.unshift({
        id: summary.roomId,
        mode: summary.mode,
        score: p.score,
        kills: p.kills,
        deaths: p.deaths,
        won,
        playedAt: new Date(summary.timestamp).toISOString(),
      });
      mem.recentMatches = mem.recentMatches.slice(0, 15);
    }

    if (!admin) return;

    try {
      const { data: matchRow, error: matchErr } = await admin
        .from('matches')
        .insert({
          room_code: summary.roomId.slice(0, 12),
          mode: summary.mode,
          winner_team: summary.winnerTeam,
          duration_ms: summary.durationMs,
          ended_reason: summary.endedReason,
          wave_reached: summary.waveReached ?? null,
        })
        .select('id')
        .single();

      if (matchErr || !matchRow) return;

      const persistedPlayers = summary.players.filter((p) => !p.playerId.startsWith('op_'));
      if (persistedPlayers.length === 0) return;

      for (const p of persistedPlayers) {
        const won =
          summary.winnerTeam !== 'draw' &&
          ((summary.mode === 'tdm' && p.team === summary.winnerTeam) ||
            (summary.mode === 'ffa' && summary.mvpPlayerId === p.playerId));

        await admin.from('match_participants').insert({
          match_id: matchRow.id,
          player_id: p.playerId,
          team: p.team,
          kills: p.kills,
          deaths: p.deaths,
          score: p.score,
          shots_fired: p.shotsFired,
          shots_hit: p.shotsHit,
          won,
        });

        await admin.rpc('increment_profile_stats', {
          p_player_id: p.playerId,
          p_kills: p.kills,
          p_deaths: p.deaths,
          p_score: p.score,
          p_shots_fired: p.shotsFired,
          p_shots_hit: p.shotsHit,
          p_won: won,
          p_best_wave: summary.waveReached ?? 0,
        });
      }
    } catch {
      // Persistence errors must never crash active combat loops
    }
  }

  async recordSoloResult(
    playerId: string,
    callsign: string,
    isGuest: boolean,
    input: {
      score: number;
      kills: number;
      deaths: number;
      shotsFired: number;
      shotsHit: number;
      waveReached: number;
      durationMs: number;
    }
  ): Promise<void> {
    const accuracyPct =
      input.shotsFired > 0 ? Math.round((input.shotsHit / input.shotsFired) * 100) : 0;
    const summary: MatchResultSummary = {
      roomId: `solo_${Date.now()}`,
      mode: 'solo',
      winnerTeam: input.kills > 0 ? 'cyan' : 'draw',
      mvpPlayerId: playerId,
      durationMs: input.durationMs,
      endedReason: 'extracted',
      waveReached: input.waveReached,
      timestamp: Date.now(),
      players: [
        {
          playerId,
          callsign,
          team: 'cyan',
          kills: input.kills,
          deaths: input.deaths,
          score: input.score,
          shotsFired: input.shotsFired,
          shotsHit: input.shotsHit,
          accuracyPct,
        },
      ],
    };
    await this.recordMatchResult(summary);
  }

  async getProfile(id: string, callsign: string, isGuest: boolean): Promise<PlayerProfile> {
    const admin = getSupabaseAdmin();
    if (admin && !isGuest) {
      try {
        const { data: profile } = await admin
          .from('profiles')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (profile) {
          const { data: recent } = await admin
            .from('match_participants')
            .select('match_id, score, kills, deaths, won, created_at, matches(mode)')
            .eq('player_id', id)
            .order('created_at', { ascending: false })
            .limit(12);

          const shotsFired = Number(profile.total_shots_fired ?? 0);
          const shotsHit = Number(profile.total_shots_hit ?? 0);
          return {
            id,
            callsign: profile.callsign,
            isGuest: false,
            rank: computeRank(Number(profile.total_score ?? 0)),
            totalKills: Number(profile.total_kills ?? 0),
            totalDeaths: Number(profile.total_deaths ?? 0),
            totalMatches: Number(profile.total_matches ?? 0),
            totalWins: Number(profile.total_wins ?? 0),
            totalScore: Number(profile.total_score ?? 0),
            bestSoloWave: Number(profile.best_solo_wave ?? 0),
            accuracyPct: shotsFired > 0 ? Math.round((shotsHit / shotsFired) * 100) : 0,
            recentMatches: (recent ?? []).map((row: Record<string, unknown>) => ({
              id: String(row.match_id),
              mode: ((row.matches as { mode?: GameMode } | null)?.mode ?? 'ffa') as GameMode,
              score: Number(row.score ?? 0),
              kills: Number(row.kills ?? 0),
              deaths: Number(row.deaths ?? 0),
              won: Boolean(row.won),
              playedAt: String(row.created_at),
            })),
          };
        }
      } catch {
        // Fallback to memory ledger if Supabase unavailable
      }
    }

    const mem = this.getOrCreateMemoryProfile(id, callsign, isGuest);
    return {
      id: mem.id,
      callsign: mem.callsign,
      isGuest: mem.isGuest,
      rank: computeRank(mem.totalScore),
      totalKills: mem.totalKills,
      totalDeaths: mem.totalDeaths,
      totalMatches: mem.totalMatches,
      totalWins: mem.totalWins,
      totalScore: mem.totalScore,
      bestSoloWave: mem.bestSoloWave,
      accuracyPct:
        mem.totalShotsFired > 0 ? Math.round((mem.totalShotsHit / mem.totalShotsFired) * 100) : 0,
      recentMatches: mem.recentMatches,
    };
  }

  async getLeaderboard(limit = 25): Promise<LeaderboardEntry[]> {
    const admin = getSupabaseAdmin();
    if (admin) {
      try {
        const { data } = await admin
          .from('profiles')
          .select('id, callsign, total_score, total_kills, total_wins, total_shots_fired, total_shots_hit, best_solo_wave')
          .order('total_score', { ascending: false })
          .limit(limit);
        if (data && data.length > 0) {
          return data.map((row, idx) => {
            const fired = Number(row.total_shots_fired ?? 0);
            const hit = Number(row.total_shots_hit ?? 0);
            return {
              rank: idx + 1,
              playerId: row.id,
              callsign: row.callsign,
              totalScore: Number(row.total_score ?? 0),
              totalKills: Number(row.total_kills ?? 0),
              totalWins: Number(row.total_wins ?? 0),
              accuracyPct: fired > 0 ? Math.round((hit / fired) * 100) : 0,
              bestSoloWave: Number(row.best_solo_wave ?? 0),
            };
          });
        }
      } catch {
        // Fallback to live in-memory rankings
      }
    }

    const entries = Array.from(this.memoryProfiles.values())
      .filter((p) => p.totalMatches > 0 || p.totalScore > 0)
      .sort((a, b) => b.totalScore - a.totalScore || b.totalKills - a.totalKills)
      .slice(0, limit);

    return entries.map((mem, idx) => ({
      rank: idx + 1,
      playerId: mem.id,
      callsign: mem.callsign,
      totalScore: mem.totalScore,
      totalKills: mem.totalKills,
      totalWins: mem.totalWins,
      accuracyPct:
        mem.totalShotsFired > 0 ? Math.round((mem.totalShotsHit / mem.totalShotsFired) * 100) : 0,
      bestSoloWave: mem.bestSoloWave,
    }));
  }
}
