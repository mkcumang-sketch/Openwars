import React, { Suspense, lazy, useEffect } from 'react';
import { PopupManager } from './components/PopupManager';
import {
  normalizeAngle,
  type DamageDirectionEvent,
  type HealConfirmEvent,
  type HitConfirmEvent,
  type KillFeedEvent,
  type MatchResultSummary,
  type RoomNoticeEvent,
  type RoomSnapshot,
  type ShotVisualEvent,
} from '@lightwars/shared';
import { audioEngine } from './lib/audio';
import { cameraEngine } from './lib/camera';
import { connectGameSocket, disconnectGameSocket } from './lib/socket';
import { getSupabaseClient } from './lib/supabase';
import { useGameStore } from './store/useGameStore';
import { SplashScreen } from './screens/SplashScreen';
import { AuthScreen } from './screens/AuthScreen';
import { LobbyScreen } from './screens/LobbyScreen';

const ArmoryScreen = lazy(() =>
  import('./screens/ArmoryScreen').then((m) => ({ default: m.ArmoryScreen }))
);
const DroneDatabaseScreen = lazy(() =>
  import('./screens/DroneDatabaseScreen').then((m) => ({ default: m.DroneDatabaseScreen }))
);
const RewardsScreen = lazy(() =>
  import('./screens/RewardsScreen').then((m) => ({ default: m.RewardsScreen }))
);
const CreditsPrivacyScreen = lazy(() =>
  import('./screens/CreditsPrivacyScreen').then((m) => ({ default: m.CreditsPrivacyScreen }))
);
const ProfileScreen = lazy(() =>
  import('./screens/ProfileScreen').then((m) => ({ default: m.ProfileScreen }))
);
const SoloSetupScreen = lazy(() =>
  import('./screens/SoloSetupScreen').then((m) => ({ default: m.SoloSetupScreen }))
);
const NearbyScreen = lazy(() =>
  import('./screens/NearbyScreen').then((m) => ({ default: m.NearbyScreen }))
);
const MatchmakingScreen = lazy(() =>
  import('./screens/MatchmakingScreen').then((m) => ({ default: m.MatchmakingScreen }))
);
const PrivateRoomScreen = lazy(() =>
  import('./screens/PrivateRoomScreen').then((m) => ({ default: m.PrivateRoomScreen }))
);
const WaitingRoomScreen = lazy(() =>
  import('./screens/WaitingRoomScreen').then((m) => ({ default: m.WaitingRoomScreen }))
);
const CombatScreen = lazy(() =>
  import('./screens/CombatScreen').then((m) => ({ default: m.CombatScreen }))
);
const ResultsScreen = lazy(() =>
  import('./screens/ResultsScreen').then((m) => ({ default: m.ResultsScreen }))
);
const LeaderboardScreen = lazy(() =>
  import('./screens/LeaderboardScreen').then((m) => ({ default: m.LeaderboardScreen }))
);
const SettingsScreen = lazy(() =>
  import('./screens/SettingsScreen').then((m) => ({ default: m.SettingsScreen }))
);

export function App() {
  const screen = useGameStore((s) => s.screen);
  const operator = useGameStore((s) => s.operator);
  const setOperator = useGameStore((s) => s.setOperator);
  const setSocketConnected = useGameStore((s) => s.setSocketConnected);
  const setPingMs = useGameStore((s) => s.setPingMs);
  const setRoomSnapshot = useGameStore((s) => s.setRoomSnapshot);
  const pushShotEvent = useGameStore((s) => s.pushShotEvent);
  const triggerHitMarker = useGameStore((s) => s.triggerHitMarker);
  const pushKillFeed = useGameStore((s) => s.pushKillFeed);
  const pushRoomNotice = useGameStore((s) => s.pushRoomNotice);
  const setMatchResult = useGameStore((s) => s.setMatchResult);
  const setScreen = useGameStore((s) => s.setScreen);

  useEffect(() => {
    if (screen !== 'combat') {
      cameraEngine.stop();
    }
  }, [screen]);

  useEffect(() => {
    const restore = async () => {
      const sb = getSupabaseClient();
      if (sb) {
        const { data } = await sb.auth.getSession();
        if (data.session) {
          const callsign =
            (data.session.user.user_metadata?.callsign as string | undefined) ||
            data.session.user.email?.split('@')[0] ||
            'OPERATOR';
          setOperator({
            id: data.session.user.id,
            callsign,
            isGuest: false,
            token: data.session.access_token,
          });
          return;
        }
      }

      const raw = sessionStorage.getItem('lw_session');
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed?.id && parsed?.callsign && parsed?.token) {
            setOperator(parsed);
          }
        } catch {
          sessionStorage.removeItem('lw_session');
        }
      }
    };
    void restore();
  }, []);

  useEffect(() => {
    if (!operator?.token) {
      disconnectGameSocket();
      setSocketConnected(false);
      useGameStore.getState().dismissPopup('conn_lost');
      return;
    }

    const socket = connectGameSocket(operator.token);

    const onConnect = () => {
      const wasDisconnected = !useGameStore.getState().socketConnected;
      setSocketConnected(true);
      useGameStore.getState().dismissPopup('conn_lost');
      if (wasDisconnected) {
        useGameStore.getState().pushPopup({
          kind: 'connection',
          title: 'RECONNECTED',
          dedupeKey: 'conn_restored',
          durationMs: 2200,
        });
      }
      const currentRoom = useGameStore.getState().roomSnapshot;
      if (currentRoom && currentRoom.phase !== 'ended') {
        socket.emit(
          'room:rejoin',
          { roomId: currentRoom.roomId },
          (ack: { ok: boolean; snapshot?: RoomSnapshot }) => {
            if (ack?.ok && ack.snapshot) {
              setRoomSnapshot(ack.snapshot);
            }
          }
        );
      }
    };

    const onDisconnect = () => {
      setSocketConnected(false);
      if (useGameStore.getState().operator) {
        useGameStore.getState().pushPopup({
          kind: 'connection',
          title: 'CONNECTION LOST',
          subtitle: 'Attempting to reconnect...',
          critical: true,
          dedupeKey: 'conn_lost',
        });
      }
    };

    const onConnectError = (err: Error) => {
      setSocketConnected(false);
      if (err.message.includes('UNAUTHORIZED')) {
        sessionStorage.removeItem('lw_session');
        setOperator(null);
        setRoomSnapshot(null);
        setScreen('auth');
      }
    };

    const onSnapshot = (snap: RoomSnapshot) => {
      const prev = useGameStore.getState().roomSnapshot;
      const myPrev = prev?.players.find((p) => p.id === operator.id);
      const myNow = snap.players.find((p) => p.id === operator.id);
      if (myPrev && myNow && (myNow.hp < myPrev.hp || myNow.shield < myPrev.shield)) {
        audioEngine.playDamage();
        useGameStore.getState().triggerDamageFlash();
      }
      setRoomSnapshot(snap);
    };

    const onShot = (shot: ShotVisualEvent) => {
      if (shot.shooterId !== operator.id) {
        const snap = useGameStore.getState().roomSnapshot;
        const me = snap?.players.find((p) => p.id === operator.id);
        if (me) {
          audioEngine.playSpatialShot(shot.weaponId, shot.origin, me.position, me.yaw);
        }
      }
      pushShotEvent(shot);
    };

    const onDamaged = (ev: DamageDirectionEvent) => {
      const snap = useGameStore.getState().roomSnapshot;
      const me = snap?.players.find((p) => p.id === operator.id);
      if (me) {
        const worldAngle = Math.atan2(
          ev.attackerPos.x - me.position.x,
          -(ev.attackerPos.z - me.position.z)
        );
        const relAngle = normalizeAngle(worldAngle + me.yaw);
        useGameStore.getState().triggerDamageIndicator(relAngle, ev.crit);
        if (me.hp > 0 && me.hp <= 30) {
          audioEngine.playVoiceCallout('Low health');
        }
      }
      audioEngine.playDamage();
      useGameStore.getState().triggerDamageFlash();
    };

    const onHit = (confirm: HitConfirmEvent) => {
      audioEngine.playHit(confirm.crit);
      triggerHitMarker(confirm);
      if (confirm.hitZone === 'head') {
        useGameStore.getState().pushPopup({
          kind: 'headshot',
          title: 'HEADSHOT CONFIRMED',
          subtitle: `${confirm.targetName} · ${confirm.damage} DMG`,
          dedupeKey: 'headshot_confirm',
          durationMs: 2000,
        });
      }
    };

    const onKill = (kill: KillFeedEvent) => {
      if (kill.killerId === operator.id) {
        audioEngine.playKill();
        audioEngine.playVoiceCallout('Target eliminated');
      }
      pushKillFeed(kill);
      useGameStore.getState().pushPopup({
        kind: 'kill',
        title: kill.killerId === operator.id ? 'TARGET ELIMINATED' : `${kill.killerCallsign} → ${kill.victimCallsign}`,
        subtitle: `${kill.victimCallsign} · ${kill.weaponId.toUpperCase()}`,
        durationMs: 2600,
      });
    };

    const onHealed = (ev: HealConfirmEvent) => {
      if (ev.playerId === operator.id) {
        audioEngine.playHeal();
        useGameStore.getState().triggerHealFlash();
        useGameStore.getState().dismissPopup('low_hp');
        useGameStore.getState().pushPopup({
          kind: 'health',
          title: ev.source === 'pickup' ? 'HEALTH KIT COLLECTED' : 'MEDKIT APPLIED',
          subtitle: `+${ev.amount} HP`,
          dedupeKey: 'heal_ev',
          durationMs: 2200,
        });
      }
    };

    const onNotice = (notice: RoomNoticeEvent) => {
      pushRoomNotice(notice);
      useGameStore.getState().pushPopup({
        kind: notice.kind === 'disconnect' || notice.kind === 'reconnect' ? 'connection' : 'room',
        title: notice.message.toUpperCase(),
        dedupeKey: `notice_${notice.kind}_${notice.message}`,
        durationMs: 2500,
      });
    };

    const onMatchEnded = (summary: MatchResultSummary) => {
      const won =
        (summary.mode === 'tdm' &&
          summary.players.find((p) => p.playerId === operator.id)?.team === summary.winnerTeam) ||
        summary.mvpPlayerId === operator.id;
      if (won) audioEngine.playVictory();
      else audioEngine.playDefeat();
      setMatchResult(summary);
      setScreen('results');
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.on('match:snapshot', onSnapshot);
    socket.on('combat:shot', onShot);
    socket.on('combat:damaged', onDamaged);
    socket.on('combat:hit', onHit);
    socket.on('combat:kill', onKill);
    socket.on('combat:healed', onHealed);
    socket.on('room:notice', onNotice);
    socket.on('match:ended', onMatchEnded);

    const pingInterval = setInterval(() => {
      if (!socket.connected) return;
      const sent = Date.now();
      socket.emit('ping:heartbeat', sent, (ack: { clientTs: number }) => {
        if (ack?.clientTs) {
          setPingMs(Math.max(1, Date.now() - ack.clientTs));
        }
      });
    }, 4000);

    return () => {
      clearInterval(pingInterval);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('match:snapshot', onSnapshot);
      socket.off('combat:shot', onShot);
      socket.off('combat:damaged', onDamaged);
      socket.off('combat:hit', onHit);
      socket.off('combat:kill', onKill);
      socket.off('combat:healed', onHealed);
      socket.off('room:notice', onNotice);
      socket.off('match:ended', onMatchEnded);
    };
  }, [operator?.token]);

  const renderScreen = () => {
    switch (screen) {
      case 'splash':
        return <SplashScreen />;
      case 'auth':
        return <AuthScreen />;
      case 'lobby':
        return <LobbyScreen />;
      case 'armory':
        return <ArmoryScreen />;
      case 'drone-database':
        return <DroneDatabaseScreen />;
      case 'rewards':
        return <RewardsScreen />;
      case 'credits':
        return <CreditsPrivacyScreen />;
      case 'profile':
        return <ProfileScreen />;
      case 'solo-setup':
        return <SoloSetupScreen />;
      case 'nearby':
        return <NearbyScreen />;
      case 'matchmaking':
        return <MatchmakingScreen />;
      case 'private':
        return <PrivateRoomScreen />;
      case 'waiting':
        return <WaitingRoomScreen />;
      case 'combat':
        return <CombatScreen />;
      case 'results':
        return <ResultsScreen />;
      case 'leaderboard':
        return <LeaderboardScreen />;
      case 'settings':
        return <SettingsScreen />;
      default:
        return <SplashScreen />;
    }
  };

  return (
    <>
      <Suspense
        fallback={
          <div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#121512] text-xs font-bold tracking-[0.14em] uppercase text-[#A6AB9D]">
            Loading...
          </div>
        }
      >
        {renderScreen()}
      </Suspense>
      <PopupManager />
    </>
  );
}

export default App;
