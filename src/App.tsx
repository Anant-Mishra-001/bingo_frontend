import React from 'react';
import { useSocket, useBingo } from './hooks';
import Lobby from './pages/Lobby';
import BoardSetup from './pages/BoardSetup';
import GamePlay from './pages/GamePlay';
import RoomStatus from './components/Game/RoomStatus';
import { Card, Button } from './components';

export const App: React.FC = () => {
  const socket = useSocket();
  const bingo = useBingo(socket);

  const { myPlayerId } = bingo;
  const myPlayerState = bingo.gameState?.players.find(
    (p: any) => p.id === myPlayerId
  );
  const myBoard = myPlayerState?.board;

  const handleCreateRoom = (name: string) => {
    bingo.createRoom(name);
  };

  const handleJoinRoom = (code: string, name: string) => {
    bingo.joinRoom(code, name);
  };

  const handleBoardSubmit = (board: number[][]) => {
    if (!bingo.roomCode) return;
    bingo.submitBoard(bingo.roomCode, board);
  };

  const handleSelectNumber = (num: number) => {
    if (!bingo.roomCode) return;
    bingo.selectNumber(bingo.roomCode, num);
  };

  // Render correct view based on Game Status
  const renderContent = () => {
    if (bingo.connection !== 'ready') {
      return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-4">
          <Card className="max-w-md p-8 border-indigo-500/20 bg-slate-900/40">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500 mx-auto mb-6"></div>
            <h3 className="text-xl font-bold text-[var(--text-primary)] mb-2">{bingo.connection === 'restoring' ? 'Restoring Match' : 'Connecting to Server'}</h3>
            <p className="text-sm text-[var(--text-secondary)]">
              {bingo.connection === 'restoring' ? 'Waiting for the current match state…' : 'Waiting for the game server…'}
            </p>
          </Card>
        </div>
      );
    }

    if (!bingo.roomCode) {
      return (
        <Lobby
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          error={bingo.error}
        />
      );
    }

    const roomStatus = (
      <RoomStatus
        roomCode={bingo.roomCode}
        players={bingo.gameState?.players ?? []}
        myPlayerId={myPlayerId}
        disconnectedUsername={bingo.gameState?.disconnectedUsername}
      />
    );

    // If game has not started, or players are still setting up
    if (bingo.gameState?.status === 'SETUP' || !myPlayerState?.boardSubmitted) {
      // Check if user already submitted the board but opponent is still setting up
      if (myPlayerState?.boardSubmitted && myBoard) {
        return (
          <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-4">
            <Card className="max-w-md p-8 border-indigo-500/20 bg-slate-900/40">
              <h3 className="text-xl font-bold text-[var(--text-primary)] mb-2">
                Your Board Is Ready
              </h3>
              <p className="text-sm text-[var(--text-secondary)] mb-4">
                The game starts when both players are ready.
              </p>
              {roomStatus}
              <Button onClick={bingo.leaveRoom} variant="outline" className="w-full mt-4">
                Leave Room
              </Button>
            </Card>
          </div>
        );
      }

      return (
        <BoardSetup
          roomStatus={roomStatus}
          onSubmit={handleBoardSubmit}
          onLeave={bingo.leaveRoom}
        />
      );
    }

    // Active gameplay or finished state
    if (bingo.gameState && myBoard) {
      return (
        <GamePlay
          gameState={bingo.gameState}
          myPlayerId={myPlayerId}
          myBoard={myBoard}
          onSelectNumber={handleSelectNumber}
          onLeaveRoom={bingo.leaveRoom}
          onRequestPlayAgain={() => bingo.roomCode && bingo.requestPlayAgain(bingo.roomCode)}
          chatLog={bingo.chatLog}
          onSendChat={(msg) => bingo.roomCode && bingo.sendChat(bingo.roomCode, msg)}
        />
      );
    }

    // Fallback if state is out of sync
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-4">
        <Card className="max-w-md p-8 border-red-500/20 bg-slate-900/40">
          <h3 className="text-xl font-bold text-[var(--text-primary)] mb-2">Error Loading Session</h3>
          <p className="text-sm text-[var(--text-secondary)] mb-6">
            An unexpected error occurred while loading your game board.
          </p>
          <Button onClick={bingo.leaveRoom} variant="primary" className="w-full">
            Return to Lobby
          </Button>
        </Card>
      </div>
    );
  };

  return (
    <main className="min-h-screen text-[var(--text-primary)] font-sans antialiased selection:bg-indigo-500/30 bg-transparent">
      {/* Background neon glows */}
      <div className="fixed -top-40 -left-40 w-96 h-96 bg-indigo-500/10 rounded-full blur-[128px] pointer-events-none" />
      <div className="fixed -bottom-40 -right-40 w-96 h-96 bg-pink-500/10 rounded-full blur-[128px] pointer-events-none" />
      
      <div className="container mx-auto px-4 py-8 relative z-10">
        {renderContent()}
      </div>
    </main>
  );
};

export default App;
