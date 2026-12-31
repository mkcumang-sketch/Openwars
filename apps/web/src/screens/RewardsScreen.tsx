import React, { useState } from 'react';
import { Award, CheckCircle2, Gift } from 'lucide-react';
import { ScreenShell } from '../components/ScreenShell';
import {
  ACHIEVEMENTS,
  getDailyRewardCredits,
  getTodayKey,
} from '../lib/progression';
import { audioEngine } from '../lib/audio';
import { useGameStore } from '../store/useGameStore';

export function RewardsScreen() {
  const progression = useGameStore((s) => s.progression);
  const claimDailyReward = useGameStore((s) => s.claimDailyReward);
  const claimAchievement = useGameStore((s) => s.claimAchievement);
  const setScreen = useGameStore((s) => s.setScreen);
  const [notice, setNotice] = useState<string | null>(null);

  const today = getTodayKey();
  const claimedToday = progression.lastDailyClaimDate === today;
  const nextDailyAmount = getDailyRewardCredits(claimedToday ? progression.dailyStreak : progression.dailyStreak);

  const handleDailyClaim = () => {
    const res = claimDailyReward();
    if (res.ok) {
      audioEngine.playPickup();
      setNotice(`Claimed +${res.creditsAdded} Credits (Day ${res.streak} streak)`);
    } else if (res.reason) {
      setNotice(res.reason);
    }
  };

  return (
    <ScreenShell
      title="Rewards & Achievements"
      subtitle={`${progression.credits} Credits available`}
      onBack={() => setScreen('lobby')}
    >
      {notice && (
        <div
          role="status"
          className="ow-card rounded-lg border border-[#D96B27]/60 bg-[#D96B27]/12 px-4 py-2.5 text-xs font-bold text-[#F2EFE8]"
        >
          {notice}
        </div>
      )}

      {/* Idempotent Daily Reward Card */}
      <div className="ow-card flex flex-wrap items-center justify-between gap-4 rounded-xl p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#D96B27]/20">
            <Gift className="h-5 w-5 text-[#D96B27]" aria-hidden="true" />
          </div>
          <div>
            <div className="ow-section-label">Daily Reward</div>
            <div className="text-base font-extrabold text-[#F2EFE8]">
              {claimedToday
                ? `Claimed Today • Day ${progression.dailyStreak} Streak`
                : `Claim +${nextDailyAmount} Credits`}
            </div>
            <p className="mt-0.5 text-xs text-[#A6AB9D]">
              One local claim per calendar day. Come back tomorrow to keep your streak.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={claimedToday}
          onClick={handleDailyClaim}
          className={`h-11 rounded-lg px-5 text-xs font-extrabold uppercase ${
            claimedToday
              ? 'bg-white/10 text-[#A6AB9D] cursor-not-allowed'
              : 'ow-btn-primary active:scale-[0.98]'
          }`}
        >
          {claimedToday ? 'Claimed Today' : 'Claim Daily'}
        </button>
      </div>

      {/* Achievements List */}
      <div className="ow-card flex flex-col gap-3 rounded-xl p-4">
        <div className="flex items-center justify-between">
          <span className="ow-section-label flex items-center gap-1.5">
            <Award className="h-4 w-4 text-[#D96B27]" aria-hidden="true" />
            Achievements
          </span>
          <span className="text-xs font-bold text-[#A6AB9D]">
            {progression.claimedAchievements.length}/{ACHIEVEMENTS.length} Claimed
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {ACHIEVEMENTS.map((a) => {
            const current = Math.min(a.target, a.progress(progression));
            const pct = Math.round((current / Math.max(1, a.target)) * 100);
            const complete = current >= a.target;
            const claimed = progression.claimedAchievements.includes(a.id);

            return (
              <div
                key={a.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-400/15 bg-[#121512]/70 p-3.5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-extrabold text-[#F2EFE8]">{a.title}</div>
                    <span className="shrink-0 rounded bg-[#D96B27]/20 px-2 py-0.5 text-[10px] font-bold text-[#FF8A3D]">
                      +{a.rewardCredits}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#A6AB9D]">{a.description}</p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full rounded-full transition-all ${
                          complete ? 'bg-[#6B7D5E]' : 'bg-[#D96B27]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="font-hud text-[11px] font-bold text-[#A6AB9D]">
                      {current}/{a.target}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!complete || claimed}
                  onClick={() => {
                    const res = claimAchievement(a.id);
                    if (res.ok) {
                      audioEngine.playPickup();
                      setNotice(`Achievement "${a.title}" claimed: +${res.creditsAdded} Credits`);
                    }
                  }}
                  className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-extrabold ${
                    claimed
                      ? 'bg-[#6B7D5E]/25 text-[#B8CAA8] cursor-default'
                      : complete
                        ? 'ow-btn-primary'
                        : 'bg-white/5 text-[#A6AB9D] cursor-not-allowed'
                  }`}
                >
                  {claimed ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Claimed</span>
                    </>
                  ) : complete ? (
                    <span>Claim Reward</span>
                  ) : (
                    <span>In Progress</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </ScreenShell>
  );
}
