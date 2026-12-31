import React from 'react';
import { Camera, Compass, Cpu, RotateCcw, Volume2 } from 'lucide-react';
import { ScreenShell } from '../components/ScreenShell';
import { StatusPill } from '../components/StatusPill';
import { audioEngine } from '../lib/audio';
import { cameraEngine } from '../lib/camera';
import { motionController } from '../lib/motion';
import { useGameStore, type AimMode, type QualityMode } from '../store/useGameStore';

export function SettingsScreen() {
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const cameraStatus = useGameStore((s) => s.cameraStatus);
  const setCameraState = useGameStore((s) => s.setCameraState);
  const motionStatus = useGameStore((s) => s.motionStatus);
  const setMotionStatus = useGameStore((s) => s.setMotionStatus);
  const setScreen = useGameStore((s) => s.setScreen);

  const testCamera = async () => {
    const res = await cameraEngine.start();
    setCameraState(res.status, res.error ?? null);
    if (res.status === 'active') {
      setTimeout(() => cameraEngine.stop(), 600);
    }
  };

  const testMotion = async () => {
    const st = await motionController.requestPermissionAndStart();
    setMotionStatus(st);
    motionController.recalibrate();
  };

  return (
    <ScreenShell
      title="Controls & Settings"
      subtitle="Camera, aim speed, graphics, and sound"
      onBack={() => setScreen('lobby')}
    >
      <div className="ow-card flex flex-col gap-3 rounded-xl p-4">
        <div className="ow-section-label">Camera &amp; Motion</div>

        <div className="flex items-center justify-between rounded-lg border border-slate-400/20 bg-[#121512]/70 p-3">
          <div className="flex items-center gap-2.5">
            <Camera className="h-4 w-4 text-[#D96B27]" aria-hidden="true" />
            <div>
              <div className="text-sm font-bold text-[#F2EFE8]">Rear Camera</div>
              <div className="text-xs text-[#A6AB9D]">Status: {cameraStatus.toUpperCase()}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={testCamera}
              className="ow-btn-secondary rounded-md px-2.5 py-1.5 text-xs"
            >
              Test
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ cameraEnabled: !settings.cameraEnabled })}
              className={`rounded-md px-3 py-1.5 text-xs ${
                settings.cameraEnabled ? 'ow-btn-primary' : 'ow-btn-secondary'
              }`}
            >
              {settings.cameraEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-slate-400/20 bg-[#121512]/70 p-3">
          <div className="flex items-center gap-2.5">
            <Compass className="h-4 w-4 text-[#D96B27]" aria-hidden="true" />
            <div>
              <div className="text-sm font-bold text-[#F2EFE8]">Phone Tilt (Gyro)</div>
              <div className="text-xs text-[#A6AB9D]">Status: {motionStatus.toUpperCase()}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={testMotion}
              className="ow-btn-primary rounded-md px-3 py-1.5 text-xs"
            >
              Turn On
            </button>
            <button
              type="button"
              aria-label="Recalibrate center aim"
              onClick={() => motionController.recalibrate()}
              className="ow-btn-secondary rounded-md p-2"
            >
              <RotateCcw className="h-4 w-4 text-[#D96B27]" />
            </button>
          </div>
        </div>
      </div>

      <div className="ow-card flex flex-col gap-3.5 rounded-xl p-4">
        <div className="ow-section-label">Aim Controls</div>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-xs text-[#A6AB9D]">
            <span>Left / Right Speed</span>
            <span className="font-bold text-[#D96B27]">{settings.sensitivityX.toFixed(2)}×</span>
          </div>
          <input
            type="range"
            min={0.4}
            max={2.4}
            step={0.05}
            value={settings.sensitivityX}
            onChange={(e) => {
              const v = Number(e.target.value);
              updateSettings({ sensitivityX: v });
              motionController.setConfig({ sensitivityX: v });
            }}
            className="accent-[#D96B27]"
          />
        </label>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-xs text-[#A6AB9D]">
            <span>Up / Down Speed</span>
            <span className="font-bold text-[#D96B27]">{settings.sensitivityY.toFixed(2)}×</span>
          </div>
          <input
            type="range"
            min={0.4}
            max={2.4}
            step={0.05}
            value={settings.sensitivityY}
            onChange={(e) => {
              const v = Number(e.target.value);
              updateSettings({ sensitivityY: v });
              motionController.setConfig({ sensitivityY: v });
            }}
            className="accent-[#D96B27]"
          />
        </label>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-xs text-[#A6AB9D]">
            <span>Tilt Dead-Zone</span>
            <span className="font-bold text-[#D96B27]">{settings.deadzoneDeg.toFixed(1)}°</span>
          </div>
          <input
            type="range"
            min={0}
            max={2.5}
            step={0.1}
            value={settings.deadzoneDeg}
            onChange={(e) => {
              const v = Number(e.target.value);
              updateSettings({ deadzoneDeg: v });
              motionController.setConfig({ deadzoneDeg: v });
            }}
            className="accent-[#D96B27]"
          />
        </label>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-[#A6AB9D]">How You Aim</span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'hybrid', label: 'Gyro + Stick' },
                { id: 'touch', label: 'Touch Drag' },
                { id: 'joystick', label: 'Joystick' },
              ] as Array<{ id: AimMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  updateSettings({ aimMode: opt.id });
                  motionController.setGyroEnabled(opt.id === 'hybrid');
                }}
                className={`rounded-lg py-2 text-xs font-bold ${
                  settings.aimMode === opt.id ? 'ow-btn-primary' : 'ow-btn-secondary'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="ow-card flex flex-col gap-3.5 rounded-xl p-4">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 ow-section-label">
            <Cpu className="h-4 w-4" aria-hidden="true" />
            Graphics &amp; Sound
          </span>
          <StatusPill label={settings.quality.toUpperCase()} tone="outline" />
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(['low', 'medium', 'high'] as QualityMode[]).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => updateSettings({ quality: q })}
              className={`rounded-lg py-2 text-xs font-bold uppercase ${
                settings.quality === q ? 'ow-btn-primary' : 'ow-btn-secondary'
              }`}
            >
              {q}
            </button>
          ))}
        </div>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-xs text-[#A6AB9D]">
            <span className="flex items-center gap-1.5">
              <Volume2 className="h-3.5 w-3.5 text-[#D96B27]" aria-hidden="true" />
              Gun &amp; Hit Volume
            </span>
            <span className="font-bold text-[#D96B27]">{Math.round(settings.volume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.volume}
            onChange={(e) => {
              const v = Number(e.target.value);
              updateSettings({ volume: v });
              audioEngine.setVolume(v);
            }}
            className="accent-[#D96B27]"
          />
        </label>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-xs text-[#A6AB9D]">
            <span className="flex items-center gap-1.5">
              <Volume2 className="h-3.5 w-3.5 text-[#D96B27]" aria-hidden="true" />
              Background Music
            </span>
            <span className="font-bold text-[#D96B27]">
              {Math.round(settings.musicVolume * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.musicVolume}
            onChange={(e) => {
              const v = Number(e.target.value);
              updateSettings({ musicVolume: v });
              audioEngine.setMusicVolume(v);
            }}
            className="accent-[#D96B27]"
          />
        </label>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-xs text-[#A6AB9D]">
            <span className="flex items-center gap-1.5">
              <Volume2 className="h-3.5 w-3.5 text-[#D96B27]" aria-hidden="true" />
              Voice Alerts
            </span>
            <span className="font-bold text-[#D96B27]">
              {settings.voiceVolume <= 0.01 ? 'MUTED' : `${Math.round(settings.voiceVolume * 100)}%`}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.voiceVolume}
            onChange={(e) => {
              const v = Number(e.target.value);
              updateSettings({ voiceVolume: v });
              audioEngine.setVoiceVolume(v);
            }}
            className="accent-[#D96B27]"
          />
        </label>

        <div className="flex items-center justify-between rounded-lg border border-slate-400/20 bg-[#121512]/70 p-3">
          <div>
            <div className="text-sm font-bold text-[#F2EFE8]">Popup Alerts</div>
            <div className="text-xs text-[#A6AB9D]">Show quick reload and status messages</div>
          </div>
          <button
            type="button"
            onClick={() => updateSettings({ notificationsEnabled: !settings.notificationsEnabled })}
            className={`rounded-md px-3 py-1.5 text-xs ${
              settings.notificationsEnabled ? 'ow-btn-primary' : 'ow-btn-secondary'
            }`}
          >
            {settings.notificationsEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setScreen('credits')}
          className="ow-btn-secondary flex h-11 items-center justify-center rounded-lg text-xs font-bold"
        >
          Credits &amp; Privacy
        </button>
      </div>
    </ScreenShell>
  );
}
