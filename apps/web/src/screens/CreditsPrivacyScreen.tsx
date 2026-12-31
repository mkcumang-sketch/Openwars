import React from 'react';
import { Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { ScreenShell } from '../components/ScreenShell';
import { useGameStore } from '../store/useGameStore';

export function CreditsPrivacyScreen() {
  const setScreen = useGameStore((s) => s.setScreen);

  return (
    <ScreenShell
      title="Credits & Privacy"
      subtitle="How your data is handled and who built this build"
      onBack={() => setScreen('settings')}
    >
      <div className="ow-card flex flex-col gap-3 rounded-xl p-4">
        <div className="ow-section-label flex items-center gap-1.5">
          <Lock className="h-4 w-4 text-[#D96B27]" aria-hidden="true" />
          Privacy &amp; Device Permissions
        </div>
        <ul className="flex flex-col gap-2 text-sm text-[#CBD5E1]">
          <li>
            <strong className="text-[#F2EFE8]">Local Progression:</strong> XP, Credits, weapon
            upgrade tiers, daily rewards, and achievements are stored locally on your device
            (`localStorage`) with checksum validation.
          </li>
          <li>
            <strong className="text-[#F2EFE8]">Camera &amp; Motion:</strong> Optional and disabled
            by default. Video frames are never uploaded or recorded.
          </li>
          <li>
            <strong className="text-[#F2EFE8]">Location (Nearby Mode):</strong> Opt-in only and
            rounded to a coarse geohash cell; exact GPS coordinates are never displayed or stored.
          </li>
          <li>
            <strong className="text-[#F2EFE8]">Auth Tokens:</strong> Sent only via HTTP
            `Authorization` headers and Socket.IO auth payloads, never in URLs.
          </li>
        </ul>
      </div>

      <div className="ow-card flex flex-col gap-3 rounded-xl p-4">
        <div className="ow-section-label flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-[#6B7D5E]" aria-hidden="true" />
          Security Hardening
        </div>
        <p className="text-sm text-[#CBD5E1]">
          Authoritative multiplayer server validates fire rates, ammo, hits, private room codes,
          and rate limits. Passwords use async `scrypt` hashing, and Supabase profile tables enforce
          row-level security.
        </p>
      </div>

      <div className="ow-card flex flex-col gap-2 rounded-xl p-4">
        <div className="ow-section-label flex items-center gap-1.5">
          <Sparkles className="h-4 w-4 text-[#D96B27]" aria-hidden="true" />
          Credits
        </div>
        <p className="text-sm text-[#CBD5E1]">
          DRONE INVASION — Hybrid WebGL/Three.js vertical slice &amp; UE5 C++ architecture skeleton.
          All 3D rooms, drones, weapons, PBR canvas textures, and Web Audio SFX are generated
          procedurally in-engine with zero external media packs.
        </p>
      </div>
    </ScreenShell>
  );
}
