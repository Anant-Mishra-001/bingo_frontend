import { useState } from 'react';

export interface RoomPlayer {
  id: string;
  username: string;
  boardSubmitted: boolean;
}

interface RoomStatusProps {
  roomCode: string;
  players: RoomPlayer[];
  myPlayerId: string;
  disconnectedUsername?: string;
}

export default function RoomStatus({
  roomCode, players, myPlayerId, disconnectedUsername,
}: RoomStatusProps) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const inviteLink = new URL(window.location.pathname, window.location.origin);
  inviteLink.search = roomCode;

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink.href);
      setCopyState('copied');
    } catch {
      setCopyState('manual');
    }
  };

  return (
    <section aria-label="Room and player status" className="w-full space-y-3 rounded-xl border border-slate-800 bg-slate-950/40 p-4 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-[var(--text-secondary)]">
          Room Code: <strong className="font-mono text-indigo-300">{roomCode}</strong>
        </p>
        <button
          type="button"
          onClick={copyInvite}
          className="rounded-lg border border-indigo-500/30 px-3 py-1.5 text-sm font-semibold text-indigo-300 hover:bg-indigo-500/15"
        >
          Copy Invite Link
        </button>
      </div>
      {copyState === 'manual' && (
        <input
          aria-label="Invite link"
          className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm text-slate-100"
          value={inviteLink.href}
          readOnly
          onFocus={event => event.currentTarget.select()}
        />
      )}
      <p role="status" className={copyState === 'idle' ? 'sr-only' : 'text-sm text-slate-300'}>
        {copyState === 'copied' && 'Invite link copied.'}
        {copyState === 'manual' && 'Select the invite link to copy it manually.'}
      </p>
      <ul aria-label="Players" aria-live="polite" className="space-y-2 text-sm">
        {players.map(player => {
          const reconnecting = player.username === disconnectedUsername;
          return (
            <li key={player.id} className="flex justify-between gap-3">
              <span className="min-w-0 break-words text-slate-100">
                {player.username}{player.id === myPlayerId && ' (you)'}
              </span>
              <span className={player.boardSubmitted && !reconnecting ? 'shrink-0 text-emerald-300' : 'shrink-0 text-slate-300'}>
                {reconnecting ? 'Reconnecting' : player.boardSubmitted ? 'Ready' : 'Setting up'}
              </span>
            </li>
          );
        })}
        {players.length < 2 && <li className="text-slate-400">Waiting for another player to join</li>}
      </ul>
    </section>
  );
}
