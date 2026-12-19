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
      title="VISOR SETTINGS"
      subtitle="Calibration, sensors, audio and quality"
      onBack={() => setScreen('lobby')}
    >
      <div className="ow-card flex flex-col gap-3 rounded-lg p-4">
        <div className="text-sm font-bold text-[#FFFFFF]">HARDWARE SENSORS</div>

        <div className="flex items-center justify-between rounded-md border border-[#303030] bg-[#080808] p-3">
          <div className="flex items-center gap-2.5">
            <Camera className="h-4 w-4 text-[#FFFFFF]" aria-hidden="true" />
            <div>
              <div className="text-sm font-semibold text-[#FFFFFF]">Rear Camera Feed</div>
              <div className="text-xs text-[#A0A0A0]">Status: {cameraStatus.toUpperCase()}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={testCamera}
              className="ow-btn-secondary rounded px-2.5 py-1.5 text-xs"
            >
              TEST
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ cameraEnabled: !settings.cameraEnabled })}
              className={`rounded px-2.5 py-1.5 text-xs ${
                settings.cameraEnabled ? 'ow-btn-primary' : 'ow-btn-secondary'
              }`}
            >
              {settings.cameraEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-md border border-[#303030] bg-[#080808] p-3">
          <div className="flex items-center gap-2.5">
            <Compass className="h-4 w-4 text-[#FFFFFF]" aria-hidden="true" />
            <div>
              <div className="text-sm font-semibold text-[#FFFFFF]">Gyroscope / Motion</div>
              <div className="text-xs text-[#A0A0A0]">Status: {motionStatus.toUpperCase()}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={testMotion}
              className="ow-btn-primary rounded px-2.5 py-1.5 text-xs"
            >
              ENABLE
            </button>
            <button
              type="button"
              aria-label="Recalibrate center aim"
              onClick={() => motionController.recalibrate()}
              className="ow-btn-secondary rounded p-2"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="ow-card flex flex-col gap-3.5 rounded-lg p-4">
        <div className="text-sm font-bold text-[#FFFFFF]">MOTION &amp; AIM TUNING</div>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-xs text-[#A0A0A0]">
            <span>HORIZONTAL SENSITIVITY</span>
            <span className="font-semibold text-[#FFFFFF]">
              {settings.sensitivityX.toFixed(2)}x
            </span>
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
            className="accent-[#FFFFFF]"
          />
        </label>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-xs text-[#A0A0A0]">
            <span>VERTICAL SENSITIVITY</span>
            <span className="font-semibold text-[#FFFFFF]">
              {settings.sensitivityY.toFixed(2)}x
            </span>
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
            className="accent-[#FFFFFF]"
          />
        </label>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-xs text-[#A0A0A0]">
            <span>GYRO DEAD-ZONE</span>
            <span className="font-semibold text-[#FFFFFF]">
              {settings.deadzoneDeg.toFixed(1)}°
            </span>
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
            className="accent-[#FFFFFF]"
          />
        </label>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-[#A0A0A0]">CONTROL SCHEME</span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'hybrid', label: 'GYRO + STICK' },
                { id: 'touch', label: 'TOUCH DRAG' },
                { id: 'joystick', label: 'JOYSTICK' },
              ] as Array<{ id: AimMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateSettings({ aimMode: opt.id })}
                className={`rounded-md py-2 text-xs font-bold ${
                  settings.aimMode === opt.id ? 'ow-btn-primary' : 'ow-btn-secondary'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="ow-card flex flex-col gap-3.5 rounded-lg p-4">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-sm font-bold text-[#FFFFFF]">
            <Cpu className="h-4 w-4" aria-hidden="true" />
            RENDERING &amp; AUDIO
          </span>
          <StatusPill label={settings.quality.toUpperCase()} tone="outline" />
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(['low', 'medium', 'high'] as QualityMode[]).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => updateSettings({ quality: q })}
              className={`rounded-md py-2 text-xs font-bold uppercase ${
                settings.quality === q ? 'ow-btn-primary' : 'ow-btn-secondary'
              }`}
            >
              {q}
            </button>
          ))}
        </div>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-xs text-[#A0A0A0]">
            <span className="flex items-center gap-1.5">
              <Volume2 className="h-3.5 w-3.5 text-[#FFFFFF]" aria-hidden="true" />
              SFX VOLUME
            </span>
            <span className="font-semibold text-[#FFFFFF]">
              {Math.round(settings.volume * 100)}%
            </span>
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
            className="accent-[#FFFFFF]"
          />
        </label>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-xs text-[#A0A0A0]">
            <span className="flex items-center gap-1.5">
              <Volume2 className="h-3.5 w-3.5 text-[#FFFFFF]" aria-hidden="true" />
              MUSIC / AMBIENCE
            </span>
            <span className="font-semibold text-[#FFFFFF]">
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
            className="accent-[#FFFFFF]"
          />
        </label>
      </div>
    </ScreenShell>
  );
}
