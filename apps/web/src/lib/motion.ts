import { clamp, normalizeAngle } from '@lightwars/shared';

export type MotionStatus = 'idle' | 'active' | 'denied' | 'unavailable';

interface MotionConfig {
  sensitivityX: number;
  sensitivityY: number;
  deadzoneDeg: number;
}

type OrientationEventWithIOS = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<'granted' | 'denied'>;
};

/**
 * Normalizes mobile DeviceOrientationEvent across iOS Safari & Android Chrome,
 * supports aim-center calibration, dead-zone filtering, smoothing, and touch fallback.
 */
export class MotionController {
  private status: MotionStatus = 'idle';
  private listening = false;
  private hasReceivedSensorSample = false;

  private baselineYaw: number | null = null;
  private baselinePitch: number | null = null;
  private rawYaw = 0;
  private rawPitch = 0;

  private gyroYawOffset = 0;
  private gyroPitchOffset = 0;
  private gyroEnabled = true;
  private adsFovScale = 1.0;
  private touchYawOffset = 0;
  private touchPitchOffset = 0;

  private smoothedYaw = 0;
  private smoothedPitch = 0;

  private config: MotionConfig = {
    sensitivityX: 1.0,
    sensitivityY: 1.0,
    deadzoneDeg: 0.4,
  };

  private onStatusChange?: (status: MotionStatus) => void;

  setConfig(cfg: Partial<MotionConfig>): void {
    this.config = { ...this.config, ...cfg };
  }

  setGyroEnabled(enabled: boolean): void {
    this.gyroEnabled = enabled;
    if (!enabled) {
      this.gyroYawOffset = 0;
      this.gyroPitchOffset = 0;
    }
  }

  /**
   * Scales aim sensitivity with active FOV per fps-shooter skill:
   * scale = tan(adsFov / 2) / tan(hipFov / 2)
   */
  setAdsFovScale(scale: number): void {
    this.adsFovScale = clamp(scale, 0.25, 1.0);
  }

  setStatusListener(cb: ((status: MotionStatus) => void) | undefined): void {
    this.onStatusChange = cb;
  }

  getStatus(): MotionStatus {
    return this.status;
  }

  isSensorLive(): boolean {
    return this.status === 'active' && this.hasReceivedSensorSample;
  }

  requiresIOSPermission(): boolean {
    if (typeof window === 'undefined' || typeof DeviceOrientationEvent === 'undefined') return false;
    const ctor = DeviceOrientationEvent as OrientationEventWithIOS;
    return typeof ctor.requestPermission === 'function';
  }

  async requestPermissionAndStart(): Promise<MotionStatus> {
    if (typeof window === 'undefined' || typeof DeviceOrientationEvent === 'undefined') {
      this.setStatus('unavailable');
      return 'unavailable';
    }

    const ctor = DeviceOrientationEvent as OrientationEventWithIOS;
    if (typeof ctor.requestPermission === 'function') {
      try {
        const res = await ctor.requestPermission();
        if (res !== 'granted') {
          this.setStatus('denied');
          return 'denied';
        }
      } catch {
        this.setStatus('denied');
        return 'denied';
      }
    }

    this.startListening();
    return this.status;
  }

  startListening(): void {
    if (typeof window === 'undefined' || typeof DeviceOrientationEvent === 'undefined') {
      this.setStatus('unavailable');
      return;
    }
    if (this.listening) return;

    this.listening = true;
    this.setStatus('active');

    window.addEventListener('deviceorientationabsolute', this.handleOrientation as EventListener, true);
    window.addEventListener('deviceorientation', this.handleOrientation as EventListener, true);
  }

  stopListening(): void {
    if (!this.listening || typeof window === 'undefined') return;
    this.listening = false;
    window.removeEventListener('deviceorientationabsolute', this.handleOrientation as EventListener, true);
    window.removeEventListener('deviceorientation', this.handleOrientation as EventListener, true);
  }

  recalibrate(): void {
    if (this.hasReceivedSensorSample) {
      this.baselineYaw = this.rawYaw;
      this.baselinePitch = this.rawPitch;
    }
    this.gyroYawOffset = 0;
    this.gyroPitchOffset = 0;
    this.touchYawOffset = 0;
    this.touchPitchOffset = 0;
    this.smoothedYaw = 0;
    this.smoothedPitch = 0;
  }

  applyTouchDelta(deltaXPx: number, deltaYPx: number): void {
    const radPerPxX = 0.0045 * this.config.sensitivityX * this.adsFovScale;
    const radPerPxY = 0.0038 * this.config.sensitivityY * this.adsFovScale;
    this.touchYawOffset = normalizeAngle(this.touchYawOffset - deltaXPx * radPerPxX);
    this.touchPitchOffset = clamp(this.touchPitchOffset - deltaYPx * radPerPxY, -1.25, 1.25);
  }

  step(dtSeconds: number): { yaw: number; pitch: number } {
    const targetYaw = normalizeAngle(this.gyroYawOffset + this.touchYawOffset);
    const targetPitch = clamp(this.gyroPitchOffset + this.touchPitchOffset, -1.25, 1.25);

    const alpha = 1 - Math.exp(-Math.min(0.25, dtSeconds) * 22);
    const yawDiff = normalizeAngle(targetYaw - this.smoothedYaw);
    this.smoothedYaw = normalizeAngle(this.smoothedYaw + yawDiff * alpha);
    this.smoothedPitch = this.smoothedPitch + (targetPitch - this.smoothedPitch) * alpha;

    return {
      yaw: this.smoothedYaw,
      pitch: this.smoothedPitch,
    };
  }

  private setStatus(status: MotionStatus): void {
    this.status = status;
    this.onStatusChange?.(status);
  }

  private handleOrientation = (ev: DeviceOrientationEvent): void => {
    if (!this.gyroEnabled) return;
    if (ev.alpha === null || ev.beta === null || ev.gamma === null) {
      if (!this.hasReceivedSensorSample) {
        // Wait briefly before declaring unavailable unless desktop emits null values
        this.hasReceivedSensorSample = false;
      }
      return;
    }

    const screenAngle =
      typeof window !== 'undefined' && window.screen?.orientation
        ? window.screen.orientation.angle
        : 0;

    // Convert device Euler angles depending on screen orientation
    const degToRad = Math.PI / 180;
    let yawRad = ev.alpha * degToRad;
    let pitchRad = (ev.beta - 90) * degToRad;

    if (screenAngle === 90) {
      pitchRad = (-ev.gamma - 90) * degToRad;
    } else if (screenAngle === -90 || screenAngle === 270) {
      pitchRad = (ev.gamma - 90) * degToRad;
    } else if (screenAngle === 180) {
      pitchRad = (-ev.beta - 90) * degToRad;
    }

    this.hasReceivedSensorSample = true;
    this.rawYaw = yawRad;
    this.rawPitch = clamp(pitchRad, -1.35, 1.35);

    if (this.baselineYaw === null || this.baselinePitch === null) {
      this.baselineYaw = this.rawYaw;
      this.baselinePitch = this.rawPitch;
    }

    const deadzoneRad = this.config.deadzoneDeg * degToRad;
    let dYaw = normalizeAngle(this.rawYaw - this.baselineYaw);
    let dPitch = this.rawPitch - this.baselinePitch;

    if (Math.abs(dYaw) < deadzoneRad) dYaw = 0;
    if (Math.abs(dPitch) < deadzoneRad) dPitch = 0;

    this.gyroYawOffset = normalizeAngle(dYaw * this.config.sensitivityX);
    this.gyroPitchOffset = clamp(dPitch * this.config.sensitivityY, -1.25, 1.25);
  };
}

export const motionController = new MotionController();
