import { useState, useEffect, useRef } from 'react';
import { Home } from './pages/Home';
import { RoomLobby } from './components/RoomLobby';
import { GameOverlay } from './components/GameOverlay';
import type { LobbyLeaderboardItem } from './components/GameOverlay';
import { api } from './services/api';
import type { Room } from './services/api';
import { GameSocket } from './websocket/GameSocket';
import { GameManager } from './game/GameManager';
import { RotateCcw, Home as HomeIcon } from 'lucide-react';

type GameState = 'HOME' | 'LOBBY' | 'PLAYING';

export default function App() {
  const [state, setState] = useState<GameState>('HOME');
  
  const [roomCode, setRoomCode] = useState('');
  const [playerId, setPlayerId] = useState('');
  const [playerName, setPlayerName] = useState('');
  
  const [room, setRoom] = useState<Room | null>(null);
  
  const [myScore, setMyScore] = useState(0);
  const [matchLeaderboard, setMatchLeaderboard] = useState<LobbyLeaderboardItem[]>([]);
  const [isWsDisconnected, setIsWsDisconnected] = useState(false);
  
  const [showGameOverModal, setShowGameOverModal] = useState(false);
  const [gameOverDetails, setGameOverDetails] = useState<{ score: number; rank: number } | null>(null);

  const socketRef = useRef<GameSocket | null>(null);
  const gameManagerRef = useRef<GameManager | null>(null);
  const canvasParentRef = useRef<HTMLDivElement | null>(null);

  const handleRoomAction = (data: {
    roomCode: string;
    playerId: string;
    playerName: string;
    color: string;
    autoStart?: boolean;
  }) => {
    setRoomCode(data.roomCode);
    setPlayerId(data.playerId);
    setPlayerName(data.playerName);
    setState('LOBBY');

    api.getRoom(data.roomCode).then((r) => {
      setRoom(r);
      
      const socket = new GameSocket(data.roomCode, data.playerId);
      socketRef.current = socket;

      socket.connect();

      socket.on('connect', () => {
        setIsWsDisconnected(false);
        if (data.autoStart && r.hostId === data.playerId) {
          setTimeout(() => {
            socket.sendStart();
          }, 400);
        }
      });

      socket.on('disconnect', () => {
        setIsWsDisconnected(true);
      });

      socket.on('ROOM_UPDATE', (updatedRoom: Room) => {
        setRoom(updatedRoom);
        if (updatedRoom.status === 'PLAYING') {
          setState('PLAYING');
        }
      });

      socket.on('GAME_START', (startedRoom: Room) => {
        setRoom(startedRoom);
        setState('PLAYING');
      });
    });
  };

  useEffect(() => {
    if (state === 'PLAYING' && canvasParentRef.current && socketRef.current) {
      setMyScore(0);
      setMatchLeaderboard([]);
      setShowGameOverModal(false);
      setGameOverDetails(null);

      const manager = new GameManager();
      gameManagerRef.current = manager;

      manager.start({
        parent: canvasParentRef.current,
        socket: socketRef.current,
        roomCode,
        playerId,
        onGameOver: (finalScore, finalRank) => {
          setGameOverDetails({ score: finalScore, rank: finalRank });
          setShowGameOverModal(true);
        },
        onLeaderboardUpdate: (lb) => {
          setMatchLeaderboard(lb);
          const me = lb.find((item) => item.playerId === playerId);
          if (me) {
            setMyScore(me.score);
          }
        },
      });

      return () => {
        manager.destroy();
        gameManagerRef.current = null;
      };
    }
  }, [state, roomCode, playerId]);

  const handleStartGame = () => {
    if (socketRef.current) {
      socketRef.current.sendStart();
    }
  };

  const handleLeaveLobby = () => {
    cleanupSession();
    setState('HOME');
  };

  const cleanupSession = () => {
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    if (gameManagerRef.current) {
      gameManagerRef.current.destroy();
      gameManagerRef.current = null;
    }
    setRoom(null);
    setRoomCode('');
    setPlayerId('');
    setMyScore(0);
    setMatchLeaderboard([]);
    setIsWsDisconnected(false);
    setShowGameOverModal(false);
    setGameOverDetails(null);
  };

  const handlePlayAgain = () => {
    cleanupSession();
    api.createRoom(playerName).then((res) => {
      handleRoomAction({
        roomCode: res.roomCode,
        playerId: res.playerId,
        playerName: res.playerName,
        color: res.color,
        autoStart: true,
      });
    });
  };

  return (
    <div className="w-screen h-screen overflow-hidden bg-[#0d0e12] select-none text-white font-sans relative">
      {state === 'HOME' && <Home onRoomAction={handleRoomAction} />}

      {state === 'LOBBY' && room && (
        <RoomLobby
          room={room}
          myPlayerId={playerId}
          onStartGame={handleStartGame}
          onLeave={handleLeaveLobby}
        />
      )}

      {state === 'PLAYING' && (
        <div className="w-full h-full relative">
          <div ref={canvasParentRef} className="w-full h-full absolute inset-0 z-10" />

          <GameOverlay
            score={myScore}
            myPlayerId={playerId}
            leaderboard={matchLeaderboard}
            isDisconnected={isWsDisconnected}
            onExit={handleLeaveLobby}
          />
        </div>
      )}

      {showGameOverModal && gameOverDetails && (
        <div className="absolute inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <div className="glass-panel p-8 w-full max-w-sm text-center flex flex-col gap-6 animate-float">
            <div>
              <span className="text-xs font-bold tracking-widest text-red-500 uppercase">Eliminated</span>
              <h2 className="text-3xl font-black mt-1 mb-1">Game Over</h2>
            </div>

            <div className="glass-card p-5 flex flex-col gap-4 border-red-500/15 bg-red-500/[0.01]">
              <div className="flex justify-between items-center px-2">
                <span className="text-xs text-white/50 font-bold uppercase tracking-wider">Final Score</span>
                <span className="text-2xl font-black text-sky-400">{gameOverDetails.score} pts</span>
              </div>
              <div className="h-[1px] bg-white/5" />
              <div className="flex justify-between items-center px-2">
                <span className="text-xs text-white/50 font-bold uppercase tracking-wider">Lobby Rank</span>
                <span className="text-lg font-extrabold text-yellow-400">#{gameOverDetails.rank}</span>
              </div>
            </div>

            <div className="flex gap-3">
              <button onClick={handleLeaveLobby} className="action-btn btn-secondary flex-1 py-3.5">
                <HomeIcon className="w-4 h-4" />
                <span>Home</span>
              </button>
              <button onClick={handlePlayAgain} className="action-btn btn-primary flex-1 py-3.5 shadow-lg">
                <RotateCcw className="w-4 h-4" />
                <span>Play Again</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
