export type CameraStatus = 'idle' | 'requesting' | 'active' | 'denied' | 'unavailable';

export interface CameraResult {
  status: CameraStatus;
  error?: string;
}

export class CameraEngine {
  private stream: MediaStream | null = null;
  private videoEl: HTMLVideoElement | null = null;

  attachVideoElement(video: HTMLVideoElement | null): void {
    this.videoEl = video;
    if (video && this.stream) {
      video.srcObject = this.stream;
      void video.play().catch(() => undefined);
    }
  }

  isStreamActive(): boolean {
    return Boolean(this.stream && this.stream.getTracks().some((t) => t.readyState === 'live'));
  }

  /**
   * Must ONLY be called from an explicit user interaction (button tap).
   */
  async start(): Promise<CameraResult> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return {
        status: 'unavailable',
        error:
          typeof window !== 'undefined' && !window.isSecureContext
            ? 'Camera requires an HTTPS secure context on mobile devices.'
            : 'Camera API (getUserMedia) is unavailable in this browser.',
      };
    }

    this.stop();

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30, max: 60 },
          },
          audio: false,
        });
      } catch {
        // Fallback if strict constraints fail on single-camera/desktop devices
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      this.stream = stream;
      if (this.videoEl) {
        this.videoEl.srcObject = stream;
        this.videoEl.setAttribute('playsinline', 'true');
        this.videoEl.muted = true;
        await this.videoEl.play().catch(() => undefined);
      }

      return { status: 'active' };
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        return {
          status: 'denied',
          error: 'Camera permission was denied. Visor switched to tactical grid fallback.',
        };
      }
      return {
        status: 'unavailable',
        error:
          err instanceof Error
            ? `Camera hardware unavailable (${err.message}). Tactical fallback active.`
            : 'Camera hardware unavailable. Tactical fallback active.',
      };
    }
  }

  stop(): void {
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    if (this.videoEl) {
      this.videoEl.srcObject = null;
    }
  }
}

export const cameraEngine = new CameraEngine();
