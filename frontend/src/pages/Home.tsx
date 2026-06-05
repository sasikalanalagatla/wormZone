import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Leaderboard } from '../components/Leaderboard';
import { Play, Plus, ArrowRight, Gamepad2, Info } from 'lucide-react';

interface HomeProps {
  onRoomAction: (actionData: {
    roomCode: string;
    playerId: string;
    playerName: string;
    color: string;
    autoStart?: boolean;
  }) => void;
}

export const Home: React.FC<HomeProps> = ({ onRoomAction }) => {
  const [playerName, setPlayerName] = useState(() => {
    return localStorage.getItem('worm_zone_player_name') || '';
  });
  const [roomCode, setRoomCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    localStorage.setItem('worm_zone_player_name', playerName);
  }, [playerName]);

  const handleCreateRoom = async (autoStart = false) => {
    const trimmedName = playerName.trim() || 'Guest Worm';
    if (!playerName.trim()) {
      setPlayerName(trimmedName);
    }

    try {
      setLoading(true);
      setError('');
      const res = await api.createRoom(trimmedName);
      onRoomAction({
        roomCode: res.roomCode,
        playerId: res.playerId,
        playerName: res.playerName,
        color: res.color,
        autoStart,
      });
    } catch (err: any) {
      setError(err.message || 'Failed to create room');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCode.trim()) {
      setError('Please enter a room code');
      return;
    }

    const trimmedName = playerName.trim() || 'Guest Worm';
    if (!playerName.trim()) {
      setPlayerName(trimmedName);
    }

    try {
      setLoading(true);
      setError('');
      const res = await api.joinRoom(roomCode, trimmedName);
      onRoomAction({
        roomCode: res.roomCode,
        playerId: res.playerId,
        playerName: res.playerName,
        color: res.color,
      });
    } catch (err: any) {
      setError(err.message || 'Failed to join room');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#0d0e12] flex items-center justify-center p-6 relative overflow-hidden">
      {/* Background neon glows */}
      <div className="absolute top-[-100px] right-[-100px] w-[500px] h-[500px] bg-red-500/10 rounded-full blur-[120px]" />
      <div className="absolute bottom-[-100px] left-[-100px] w-[500px] h-[500px] bg-sky-500/10 rounded-full blur-[120px]" />

      <div className="max-w-5xl w-full flex flex-col md:flex-row gap-8 items-center justify-center z-10">
        
        {/* Play Card */}
        <div className="glass-panel p-8 w-full max-w-md flex flex-col gap-6">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-gradient-bg-primary rounded-2xl shadow-md">
              <Gamepad2 className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-black tracking-tight leading-none">WORM.ZONE</h1>
              <span className="text-[10px] font-bold tracking-widest text-sky-400 uppercase">
                Multiplayer Battle Arena
              </span>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-[10px] text-white/50 font-bold uppercase tracking-wider block mb-1.5 ml-1">
                Worm nickname
              </label>
              <input
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value.slice(0, 16))}
                placeholder="Enter Nickname"
                className="text-input"
              />
            </div>

            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl font-medium">
                {error}
              </div>
            )}

            <button
              onClick={() => handleCreateRoom(true)}
              disabled={loading}
              className="action-btn btn-primary w-full py-4 text-base shadow-lg pulse-glow"
            >
              <Play className="w-5 h-5 fill-white" />
              <span>Quick Play (Solo/Fast)</span>
            </button>

            <div className="flex items-center gap-4 text-white/20 my-2">
              <div className="h-[1px] bg-white/10 flex-1" />
              <span className="text-[10px] font-bold uppercase tracking-widest">or play with friends</span>
              <div className="h-[1px] bg-white/10 flex-1" />
            </div>

            <button
              onClick={() => handleCreateRoom(false)}
              disabled={loading}
              className="action-btn btn-secondary w-full"
            >
              <Plus className="w-4 h-4" />
              <span>Create Private Lobby</span>
            </button>

            <form onSubmit={handleJoinRoom} className="flex gap-2">
              <input
                type="text"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase().slice(0, 6))}
                placeholder="Enter Room Code (e.g. ABCD12)"
                className="text-input flex-1 text-center font-bold tracking-widest"
              />
              <button
                type="submit"
                disabled={loading || roomCode.length < 6}
                className="action-btn btn-primary px-4"
              >
                <ArrowRight className="w-5 h-5" />
              </button>
            </form>
          </div>

          <div className="mt-2 p-3.5 bg-white/[0.01] border border-white/5 rounded-2xl flex gap-3 items-start">
            <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
            <p className="text-[10px] text-white/50 leading-relaxed">
              Dodge other worms and collect food to grow! Hitting other worms makes you crash, but you can encircle them or use boost to trap them.
            </p>
          </div>
        </div>

        {/* Global Leaderboard Card */}
        <Leaderboard />

      </div>
    </div>
  );
};
