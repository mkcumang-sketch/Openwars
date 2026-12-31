import { clamp, type WeaponId } from '@lightwars/shared';
import type { WeaponAnimationTargets } from './WeaponModels';
import type { BuiltWeaponAsset } from './weaponBuilders';

export interface WeaponMechanicsState {
  shotAt: number;
  reloadStartedAt: number;
  reloadDurationMs: number;
  isReloading: boolean;
  coreSpinAngle: number;
}

/**
 * Drives realistic per-part firearm mechanics (trigger pull, reciprocating bolt,
 * bolt-action rotation, shotgun pump cycle, detachable magazine reload, and TITAN-7
 * thermal venting & core spin) identically in both FPS gameplay and Armory preview.
 */
export function stepWeaponMechanicsAnimation(
  parts: WeaponAnimationTargets,
  asset: BuiltWeaponAsset,
  weaponId: WeaponId,
  state: WeaponMechanicsState,
  now: number,
  dt: number
): void {
  const shotAge = now - state.shotAt;

  // 1. Trigger blade pull on shot
  if (parts.triggerRef) {
    if (shotAge >= 0 && shotAge < 110) {
      const p = shotAge / 110;
      parts.triggerRef.rotation.x = Math.sin(p * Math.PI) * 0.42;
    } else {
      parts.triggerRef.rotation.x = 0;
    }
  }

  // 2. Bolt / charging handle kinematics
  if (parts.boltRef) {
    const [bx, by, bz] = asset.boltOrigin;
    parts.boltRef.position.set(bx, by, bz);
    parts.boltRef.rotation.set(0, 0, 0);

    if (weaponId === 'rail') {
      // Precision bolt-action cycle: lift handle, pull rearward, push forward & lock
      if (shotAge >= 170 && shotAge < 620) {
        const p = (shotAge - 170) / 450;
        const arc = Math.sin(p * Math.PI);
        parts.boltRef.position.z = bz + arc * 0.068;
        parts.boltRef.rotation.z = -arc * 0.52;
      }
    } else if (weaponId === 'scatter') {
      // Breech bolt opens synced with pump stroke
      if (shotAge >= 140 && shotAge < 470) {
        const p = (shotAge - 140) / 330;
        parts.boltRef.position.z = bz + Math.sin(p * Math.PI) * 0.055;
      }
    } else if (shotAge >= 0 && shotAge < 95) {
      // Crisp semi/full-auto blowback reciprocation
      const p = shotAge / 95;
      parts.boltRef.position.z = bz + Math.sin(p * Math.PI) * 0.048;
    }
  }

  // 3. Shotgun pump-action forend stroke (ARC-4)
  if (parts.pumpRef) {
    const [px, py, pz] = asset.pumpOrigin;
    if (weaponId === 'scatter' && shotAge >= 140 && shotAge < 470) {
      const p = (shotAge - 140) / 330;
      parts.pumpRef.position.set(px, py, pz + Math.sin(p * Math.PI) * 0.088);
    } else {
      parts.pumpRef.position.set(px, py, pz);
    }
  }

  // 4. Detachable magazine / battery cell / shotgun shell reload cycle
  if (parts.magRef) {
    const [mx, my, mz] = asset.magOrigin;
    if (state.isReloading && state.reloadDurationMs > 0) {
      const u = clamp((now - state.reloadStartedAt) / state.reloadDurationMs, 0, 1);
      if (weaponId === 'scatter') {
        const cycle = Math.abs(Math.sin(u * Math.PI * 3));
        parts.magRef.position.set(mx, my + cycle * 0.026, mz - cycle * 0.014);
        parts.magRef.rotation.set(cycle * 0.16, 0, 0);
      } else {
        // Drop mag smoothly, pause clear, snap fresh mag up cleanly
        const drop =
          u < 0.35
            ? u / 0.35
            : u < 0.65
              ? 1
              : 1 - (u - 0.65) / 0.35;
        parts.magRef.position.set(mx, my - drop * 0.165, mz + drop * 0.02);
        parts.magRef.rotation.set(drop * 0.28, 0, 0);
      }
    } else {
      parts.magRef.position.set(mx, my, mz);
      parts.magRef.rotation.set(0, 0, 0);
    }
  }

  // 5. TITAN-7 internal containment core + thermal louver vents
  if (parts.coreRef) {
    const boost = shotAge >= 0 && shotAge < 420 ? 1 - shotAge / 420 : 0;
    state.coreSpinAngle += dt * (1.2 + boost * 10.5);
    parts.coreRef.rotation.z = state.coreSpinAngle;
    const s = 1 + boost * 0.14;
    parts.coreRef.scale.set(s, s, 1);
  }
  if (parts.ventRef) {
    const [vx, vy, vz] = asset.ventOrigin;
    const ventOpen = state.isReloading
      ? Math.sin(clamp((now - state.reloadStartedAt) / Math.max(1, state.reloadDurationMs), 0, 1) * Math.PI)
      : shotAge >= 0 && shotAge < 340
        ? Math.sin((shotAge / 340) * Math.PI) * 0.45
        : 0;
    parts.ventRef.position.set(vx, vy + ventOpen * 0.012, vz);
    parts.ventRef.scale.set(1 + ventOpen * 0.35, 1, 1);
  }

  // 6. Snappy tactical muzzle flash burst preserving weapon-specific flash scale
  if (parts.muzzleRef) {
    const flashActive = shotAge >= 0 && shotAge < 56;
    parts.muzzleRef.visible = flashActive;
    if (flashActive) {
      const base = weaponId === 'cannon' ? 1.25 : weaponId === 'rail' ? 1.35 : weaponId === 'blaster' ? 0.72 : 1.05;
      const pulse = base * (1.18 - (shotAge / 56) * 0.36);
      parts.muzzleRef.rotation.z = now * 0.08;
      parts.muzzleRef.scale.setScalar(pulse);
    }
  }
}
