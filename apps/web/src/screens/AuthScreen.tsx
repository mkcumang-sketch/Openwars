import React, { useState } from 'react';
import { KeyRound, Shield, UserCheck } from 'lucide-react';
import { ScreenShell } from '../components/ScreenShell';
import {
  createGuestSession,
  loginUserAccount,
  registerUserAccount,
} from '../lib/api';
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';
import { useGameStore } from '../store/useGameStore';

export function AuthScreen() {
  const setOperator = useGameStore((s) => s.setOperator);
  const setScreen = useGameStore((s) => s.setScreen);
  const setBannerError = useGameStore((s) => s.setBannerError);

  const supabaseEnabled = isSupabaseConfigured();
  const [tab, setTab] = useState<'callsign' | 'account'>('callsign');
  const [callsign, setCallsign] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const persistSession = (session: {
    id: string;
    callsign: string;
    isGuest: boolean;
    token: string;
  }) => {
    sessionStorage.setItem('lw_session', JSON.stringify(session));
    setOperator(session);
    setScreen('lobby');
  };

  const handleGuestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerError(null);
    setLoading(true);
    try {
      const clean = callsign.trim() || `OP_${Math.floor(100 + Math.random() * 899)}`;
      const res = await createGuestSession(clean);
      persistSession({
        id: res.operator.id,
        callsign: res.operator.callsign,
        isGuest: true,
        token: res.token,
      });
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleAccountAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerError(null);
    setInfoMsg(null);
    setLoading(true);

    try {
      const sb = getSupabaseClient();
      if (supabaseEnabled && sb) {
        if (isSignUp) {
          const cleanCallsign = callsign.trim() || email.split('@')[0];
          const { data, error } = await sb.auth.signUp({
            email,
            password,
            options: { data: { callsign: cleanCallsign } },
          });
          if (error) throw error;
          if (data.session) {
            persistSession({
              id: data.session.user.id,
              callsign: cleanCallsign,
              isGuest: false,
              token: data.session.access_token,
            });
            return;
          }
          setInfoMsg('Check your email to confirm your account before signing in.');
          return;
        }

        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (data.session) {
          const metaCallsign =
            (data.session.user.user_metadata?.callsign as string | undefined) ||
            data.session.user.email?.split('@')[0] ||
            'OPERATOR';
          persistSession({
            id: data.session.user.id,
            callsign: metaCallsign,
            isGuest: false,
            token: data.session.access_token,
          });
          return;
        }
      }

      // Custom backend password authentication (scrypt + HMAC-SHA256 bearer token)
      if (isSignUp) {
        const cleanCallsign = callsign.trim() || email.split('@')[0];
        const res = await registerUserAccount(email, cleanCallsign, password);
        persistSession({
          id: res.operator.id,
          callsign: res.operator.callsign,
          isGuest: false,
          token: res.token,
        });
      } else {
        const res = await loginUserAccount(email, password);
        persistSession({
          id: res.operator.id,
          callsign: res.operator.callsign,
          isGuest: false,
          token: res.token,
        });
      }
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenShell
      title="OPERATOR LOGIN"
      subtitle="Authenticate before entering combat"
      onBack={() => setScreen('splash')}
    >
      <div className="ow-card rounded-lg p-1.5">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => {
              setBannerError(null);
              setTab('callsign');
            }}
            className={`rounded-md py-2.5 text-sm font-bold transition ${
              tab === 'callsign' ? 'ow-btn-primary' : 'ow-btn-secondary border-transparent'
            }`}
          >
            Quick Callsign
          </button>
          <button
            type="button"
            onClick={() => {
              setBannerError(null);
              setTab('account');
            }}
            className={`rounded-md py-2.5 text-sm font-bold transition ${
              tab === 'account' ? 'ow-btn-primary' : 'ow-btn-secondary border-transparent'
            }`}
          >
            Account Login
          </button>
        </div>
      </div>

      {tab === 'callsign' ? (
        <form onSubmit={handleGuestSubmit} className="ow-card flex flex-col gap-4 rounded-lg p-5">
          <div className="flex items-start gap-3">
            <UserCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#FFFFFF]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-[#FFFFFF]">Instant Deployment</h2>
              <p className="mt-1 text-sm text-[#A0A0A0]">
                Issues a server-signed bearer token for multiplayer rooms and match telemetry.
              </p>
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-[#A0A0A0]">
              Callsign (letters, numbers, - or _)
            </span>
            <input
              type="text"
              value={callsign}
              onChange={(e) => setCallsign(e.target.value)}
              placeholder="VIPER_01"
              maxLength={18}
              className="rounded-md border border-[#303030] bg-[#080808] px-3.5 py-3 text-base text-[#FFFFFF] outline-none focus:border-[#FFFFFF]"
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="ow-btn-primary flex h-12 items-center justify-center rounded-md text-base disabled:opacity-50"
          >
            {loading ? 'AUTHENTICATING...' : 'ENTER COMBAT NETWORK'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleAccountAuth} className="ow-card flex flex-col gap-4 rounded-lg p-5">
          <div className="flex items-start gap-3">
            <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-[#FFFFFF]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-[#FFFFFF]">
                {isSignUp ? 'Create Account' : 'Sign In With Password'}
              </h2>
              <p className="mt-1 text-sm text-[#A0A0A0]">
                {supabaseEnabled
                  ? 'Authenticated via Supabase Auth.'
                  : 'Authenticated via OPENWAR custom password auth.'}
              </p>
            </div>
          </div>

          {isSignUp && (
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#A0A0A0]">
                Callsign
              </span>
              <input
                type="text"
                required
                value={callsign}
                onChange={(e) => setCallsign(e.target.value)}
                placeholder="NOVA_STRIKE"
                maxLength={18}
                className="rounded-md border border-[#303030] bg-[#080808] px-3.5 py-3 text-base text-[#FFFFFF] outline-none focus:border-[#FFFFFF]"
              />
            </label>
          )}

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-[#A0A0A0]">
              {isSignUp ? 'Email' : 'Email or Callsign'}
            </span>
            <input
              type={isSignUp ? 'email' : 'text'}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="operator@openwar.gg"
              className="rounded-md border border-[#303030] bg-[#080808] px-3.5 py-3 text-base text-[#FFFFFF] outline-none focus:border-[#FFFFFF]"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-[#A0A0A0]">
              Password
            </span>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="rounded-md border border-[#303030] bg-[#080808] px-3.5 py-3 text-base text-[#FFFFFF] outline-none focus:border-[#FFFFFF]"
            />
          </label>

          {infoMsg && (
            <div className="ow-card rounded-md border-[#FFFFFF] p-3 text-sm text-[#FFFFFF]">
              {infoMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="ow-btn-primary flex h-12 items-center justify-center rounded-md text-base disabled:opacity-50"
          >
            {loading ? 'VERIFYING...' : isSignUp ? 'CREATE ACCOUNT' : 'SIGN IN'}
          </button>

          <button
            type="button"
            onClick={() => {
              setBannerError(null);
              setIsSignUp(!isSignUp);
            }}
            className="text-center text-sm text-[#A0A0A0] underline"
          >
            {isSignUp ? 'Already have an account? Sign in' : 'Need an account? Register'}
          </button>
        </form>
      )}

      <div className="ow-card flex items-center gap-3 rounded-lg px-4 py-3 text-sm text-[#A0A0A0]">
        <Shield className="h-4 w-4 shrink-0 text-[#FFFFFF]" aria-hidden="true" />
        <span>Tokens are sent in WebSocket auth payloads and Authorization headers, never URLs.</span>
      </div>
    </ScreenShell>
  );
}
