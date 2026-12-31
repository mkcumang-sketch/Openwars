import React from 'react';
import { Crosshair, Shield, Skull, Zap } from 'lucide-react';
import { ScreenShell } from '../components/ScreenShell';
import { useGameStore } from '../store/useGameStore';

const DRONE_ENTRIES = [
  {
    name: 'Scout Drone 96',
    tag: 'WAVE 1+',
    hp: '65 HP',
    speed: 'Medium',
    threat: 'Standard',
    weakpoint: 'Red optical center eye (1.6× crit)',
    tip: 'Twin ducted rotors hover laterally. Burst the red eye before it lines up.',
  },
  {
    name: 'Heavy Attack Drone',
    tag: 'WAVE 3+',
    hp: '110 HP + Shield',
    speed: 'Slow',
    threat: 'High',
    weakpoint: 'Tri-lens cyan/green nose optic',
    tip: 'Break its shield first with rapid fire or heavy cannon.',
  },
  {
    name: 'Kamikaze Drone',
    tag: 'WAVE 2+',
    hp: '40 HP',
    speed: 'Very Fast',
    threat: 'Extreme',
    weakpoint: 'Glowing crimson nose core',
    tip: 'Charges straight at you with a warning beep. Shoot it or Dash sideways.',
  },
  {
    name: 'Sniper Drone',
    tag: 'WAVE 3+',
    hp: '55 HP',
    speed: 'Hovering',
    threat: 'High',
    weakpoint: 'Glowing amber scope lens',
    tip: 'Shows a red laser beam for 1.2s before firing. Dash out of the line!',
  },
  {
    name: 'Swarm Drone',
    tag: 'WAVE 2+',
    hp: '28 HP',
    speed: 'Agile',
    threat: 'Cluster',
    weakpoint: 'Center red sensor dot',
    tip: 'Spawns in tight packs of 3–4. SMG or Shotgun clears clusters fast.',
  },
  {
    name: 'Sphere Boss 01',
    tag: 'WAVE 3 & 5',
    hp: '340+ HP + Shield',
    speed: 'Slow',
    threat: 'Boss',
    weakpoint: 'Concentric crimson eye inside roll-cage',
    tip: 'Dual gatling pods and heavy shields. Use Dash and Health Kits wisely.',
  },
];

export function DroneDatabaseScreen() {
  const setScreen = useGameStore((s) => s.setScreen);

  return (
    <ScreenShell
      title="Drone Database"
      subtitle="Stats and weakpoint tips for every drone"
      onBack={() => setScreen('lobby')}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {DRONE_ENTRIES.map((d) => (
          <div key={d.name} className="ow-card flex flex-col gap-2.5 rounded-xl p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="text-sm font-extrabold text-[#F2EFE8]">{d.name}</div>
              <span className="shrink-0 rounded bg-[#D96B27]/20 px-2 py-0.5 text-[10px] font-bold text-[#FF8A3D]">
                {d.tag}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-[11px]">
              <div className="rounded-md bg-[#121512]/70 p-2">
                <div className="flex items-center gap-1 text-[#A6AB9D]">
                  <Shield className="h-3 w-3" aria-hidden="true" /> HP
                </div>
                <div className="mt-0.5 font-bold text-[#F2EFE8]">{d.hp}</div>
              </div>
              <div className="rounded-md bg-[#121512]/70 p-2">
                <div className="flex items-center gap-1 text-[#A6AB9D]">
                  <Zap className="h-3 w-3" aria-hidden="true" /> Speed
                </div>
                <div className="mt-0.5 font-bold text-[#F2EFE8]">{d.speed}</div>
              </div>
              <div className="rounded-md bg-[#121512]/70 p-2">
                <div className="flex items-center gap-1 text-[#A6AB9D]">
                  <Skull className="h-3 w-3" aria-hidden="true" /> Threat
                </div>
                <div className="mt-0.5 font-bold text-[#D96B27]">{d.threat}</div>
              </div>
            </div>

            <div className="flex items-start gap-1.5 text-xs text-[#F2EFE8]">
              <Crosshair className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#EF4444]" aria-hidden="true" />
              <span>{d.weakpoint}</span>
            </div>
            <p className="text-xs text-[#A6AB9D]">{d.tip}</p>
          </div>
        ))}
      </div>
    </ScreenShell>
  );
}
