import React, { useEffect } from 'react';
import type {
  HealConfirmEvent,
  HitConfirmEvent,
  KillFeedEvent,
  MatchResultSummary,
  RoomNoticeEvent,
  RoomSnapshot,
  ShotVisualEvent,
} from '@lightwars/shared';
import { audioEngine } from './lib/audio';
import { cameraEngine } from './lib/camera';
import { connectGameSocket, disconnectGameSocket } from './lib/socket';
import { getSupabaseClient } from './lib/supabase';
import { useGameStore } from './store/useGameStore';
import { SplashScreen } from './screens/SplashScreen';
import { AuthScreen } from './screens/AuthScreen';
import { LobbyScreen } from './screens/LobbyScreen';
import { ArmoryScreen } from './screens/ArmoryScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { SoloSetupScreen } from './screens/SoloSetupScreen';
import { NearbyScreen } from './screens/NearbyScreen';
import { MatchmakingScreen } from './screens/MatchmakingScreen';
import { PrivateRoomScreen } from './screens/PrivateRoomScreen';
import { WaitingRoomScreen } from './screens/WaitingRoomScreen';
import { CombatScreen } from './screens/CombatScreen';
import { ResultsScreen } from './screens/ResultsScreen';
import { LeaderboardScreen } from './screens/LeaderboardScreen';
import { SettingsScreen } from './screens/SettingsScreen';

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
      return;
    }

    const socket = connectGameSocket(operator.token);

    const onConnect = () => {
      setSocketConnected(true);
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
      pushShotEvent(shot);
    };

    const onHit = (confirm: HitConfirmEvent) => {
      audioEngine.playHit(confirm.crit);
      triggerHitMarker(confirm);
    };

    const onKill = (kill: KillFeedEvent) => {
      if (kill.killerId === operator.id) {
        audioEngine.playKill();
      }
      pushKillFeed(kill);
    };

    const onHealed = (ev: HealConfirmEvent) => {
      if (ev.playerId === operator.id) {
        audioEngine.playHeal();
        useGameStore.getState().triggerHealFlash();
      }
    };

    const onNotice = (notice: RoomNoticeEvent) => {
      pushRoomNotice(notice);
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
      socket.off('combat:hit', onHit);
      socket.off('combat:kill', onKill);
      socket.off('combat:healed', onHealed);
      socket.off('room:notice', onNotice);
      socket.off('match:ended', onMatchEnded);
    };
  }, [operator?.token]);

  switch (screen) {
    case 'splash':
      return <SplashScreen />;
    case 'auth':
      return <AuthScreen />;
    case 'lobby':
      return <LobbyScreen />;
    case 'armory':
      return <ArmoryScreen />;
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
}

export default App;
