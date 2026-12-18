import { useState, useEffect, useRef } from 'react';
import { Socket } from 'socket.io-client';

type RoomSession = { roomCode: string; playerId: string; resumeToken: string };
const sessionKey = 'bingoRoomSession';

export function useBingo(socket: Socket | null) {
  const sessionRef = useRef<RoomSession | null>(null);
  const [session, setSession] = useState<RoomSession | null>(null);
  const [connection, setConnection] = useState<'connecting' | 'restoring' | 'ready'>('connecting');
  const [gameState, setGameState] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [chatLog, setChatLog] = useState<{ username: string; message: string; createdAt: Date; isEmoji: boolean }[]>([]);

  useEffect(() => {
    if (!socket) return;

    const syncClock = () => {
      socket.emit('SYNC_CLOCK', { clientTime: Date.now() });
    };

    const onConnect = () => {
      syncClock();
      const saved = sessionStorage.getItem(sessionKey);
      if (saved) {
        const { roomCode, resumeToken } = JSON.parse(saved) as RoomSession;
        setConnection('restoring');
        socket.emit('RECONNECT_GAME', { roomCode, resumeToken });
      } else {
        setConnection('ready');
      }
    };
    const onDisconnect = () => {
      sessionRef.current = null;
      setConnection('connecting');
    };
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('SYNC_CLOCK_RESPONSE', ({ clientTime, serverTime }) => {
      const rtt = Date.now() - clientTime;
      const estimatedServerTime = serverTime + rtt / 2;
      const clockOffset = estimatedServerTime - Date.now();
      localStorage.setItem('server_clock_offset', clockOffset.toString());
    });

    const mapBackendStateToFrontend = (backendState: any): any => {
      if (!backendState) return null;

      const players = (backendState.players || []).map((p: any) => {
        const board = p.board || [];
        const disabledNumbers: number[] = [];
        const markedNumbers: number[] = [];
        if (Array.isArray(board)) {
          for (const row of board) {
            if (Array.isArray(row)) {
              for (const cell of row) {
                if (cell) {
                  if (cell.disabled) {
                    disabledNumbers.push(cell.value);
                  }
                  if (cell.marked) {
                    markedNumbers.push(cell.value);
                  }
                }
              }
            }
          }
        }

        return {
          id: p.playerId || p.id,
          username: p.username,
          linesCompleted: p.completedLines ?? 0,
          boardSubmitted: p.isReady ?? p.boardSubmitted ?? false,
          isReady: p.isReady ?? p.boardSubmitted ?? false,
          disabledNumbers,
          markedNumbers,
          completedPatterns: p.completedPatterns ?? [],
          board: board.map((row: any) => row.map((cell: any) => typeof cell === 'object' ? cell.value : cell)) || [],
        };
      });

      // Find index of currentTurnPlayerId
      const activePlayerIndex = players.findIndex((p: any) => p.id === backendState.currentTurnPlayerId);

      return {
        roomCode: backendState.roomCode,
        players,
        markedNumbers: backendState.selectedNumbers || [],
        activePlayerIndex: activePlayerIndex >= 0 ? activePlayerIndex : 0,
        status: backendState.status === 'WAITING' ? 'SETUP' : backendState.status,
        winnerId: backendState.winnerPlayerId || null,
        timerExpiresAt: backendState.timerExpiresAt,
        timerDurationRemaining: backendState.timerDurationRemaining,
        pendingSelection: backendState.pendingSelection,
        disconnectedUsername: backendState.disconnectedUsername,
        disconnectExpiresAt: backendState.disconnectExpiresAt,
        disconnectDurationRemaining: backendState.disconnectDurationRemaining,
        playAgainRequests: backendState.playAgainRequests || [],
      };
    };

    const onSession = (nextSession: RoomSession) => {
      sessionRef.current = nextSession;
      sessionStorage.setItem(sessionKey, JSON.stringify(nextSession));
      setSession(nextSession);
    };

    const onSnapshot = (state: any) => {
      if (state.roomCode !== sessionRef.current?.roomCode) return;
      setGameState(mapBackendStateToFrontend(state));
      setConnection('ready');
      setError(null);
    };

    const onSessionEnded = ({ message }: { message: string }) => {
      sessionRef.current = null;
      sessionStorage.removeItem(sessionKey);
      setSession(null);
      setGameState(null);
      setChatLog([]);
      setConnection('ready');
      setError(message);
    };

    socket.on('ROOM_SESSION', onSession);
    socket.on('ROOM_SESSION_ENDED', onSessionEnded);
    socket.on('GAME_UPDATED', onSnapshot);
    socket.on('ERROR', ({ message }) => setError(message));
    socket.on('GAME_OVER', ({ game }) => onSnapshot(game));

    socket.on('CHAT_RECEIVED', (chatMsg) => {
      setChatLog(prev => [...prev, chatMsg]);
    });

    if (socket.connected) onConnect();

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('SYNC_CLOCK_RESPONSE');
      socket.off('ROOM_SESSION', onSession);
      socket.off('ROOM_SESSION_ENDED', onSessionEnded);
      socket.off('GAME_UPDATED');
      socket.off('ERROR');
      socket.off('GAME_OVER');
      socket.off('CHAT_RECEIVED');
    };
  }, [socket]);

  // Actions
  const createRoom = (username: string) => {
    setChatLog([]);
    socket?.emit('CREATE_ROOM', { username });
  };

  const joinRoom = (roomCode: string, username: string) => {
    setChatLog([]);
    socket?.emit('JOIN_ROOM', { roomCode, username });
  };

  const leaveRoom = () => {
    socket?.emit('LEAVE_ROOM', { roomCode: sessionRef.current?.roomCode });
    sessionRef.current = null;
    sessionStorage.removeItem(sessionKey);
    setSession(null);
    setGameState(null);
    setChatLog([]);
    setError(null);
  };

  const sendChat = (roomCode: string, message: string) => {
    socket?.emit('SEND_CHAT', { roomCode, message });
  };

  const submitBoard = (roomCode: string, board: number[][]) => {
    socket?.emit('SUBMIT_BOARD', { roomCode, board });
  };

  const selectNumber = (roomCode: string, number: number) => {
    socket?.emit('SELECT_NUMBER', { roomCode, number });
  };

  const requestPlayAgain = (roomCode: string) => {
    socket?.emit('REQUEST_PLAY_AGAIN', { roomCode });
  };

  return {
    roomCode: session?.roomCode,
    myPlayerId: session?.playerId ?? '',
    connection,
    gameState,
    error,
    createRoom,
    joinRoom,
    leaveRoom,
    sendChat,
    submitBoard,
    selectNumber,
    requestPlayAgain,
    chatLog,
  };
}
