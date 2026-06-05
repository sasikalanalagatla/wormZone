import React, { useState } from 'react';
import type { Room } from '../services/api';
import { Copy, Check, Users, Play, LogOut, Shield } from 'lucide-react';

interface RoomLobbyProps {
  room: Room;
  myPlayerId: string;
  onStartGame: () => void;
  onLeave: () => void;
}

export const RoomLobby: React.FC<RoomLobbyProps> = ({
  room,
  myPlayerId,
  onStartGame,
  onLeave,
}) => {
  const [copied, setCopied] = useState(false);

  const copyCode = () => {
    navigator.clipboard.writeText(room.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const playersList = Object.values(room.players);
  const myPlayer = room.players[myPlayerId];
  const isHost = myPlayer?.host || false;

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0d0e12] p-4 relative overflow-hidden">
      {/* Background Decorative Neon Circles */}
      <div className="absolute top-1/4 left-1/4 w-[400px] h-[400px] bg-red-500/10 rounded-full blur-[100px]" />
      <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-blue-500/10 rounded-full blur-[100px]" />

      <div className="glass-panel p-8 w-full max-w-lg flex flex-col gap-6 relative z-10">
        <div className="text-center">
          <span className="text-xs font-bold tracking-widest text-white/40 uppercase">Room Lobby</span>
          <h1 className="text-3xl font-extrabold tracking-tight mt-1 mb-2">Prepare for Battle</h1>
        </div>

        {/* Room Code Card */}
        <div className="glass-card p-4 flex items-center justify-between border-dashed border-white/20">
          <div>
            <div className="text-[10px] text-white/40 font-bold uppercase tracking-wider">Share Code</div>
            <div className="text-2xl font-black tracking-wider text-sky-400">{room.code}</div>
          </div>
          <button
            onClick={copyCode}
            className="action-btn btn-secondary py-3 px-4 flex items-center gap-2"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-green-400" />
                <span className="text-green-400 text-sm font-semibold">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span className="text-sm font-semibold">Copy Code</span>
              </>
            )}
          </button>
        </div>

        {/* Connected Players list */}
        <div className="flex-1">
          <div className="flex items-center justify-between mb-3 px-1">
            <div className="flex items-center gap-2 text-white/60 font-bold text-sm">
              <Users className="w-4 h-4" />
              <span>Connected Players</span>
            </div>
            <span className="text-xs bg-white/5 border border-white/10 px-2 py-0.5 rounded-full text-white/60">
              {playersList.length} / {room.maxPlayers}
            </span>
          </div>

          <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1">
            {playersList.map((player) => {
              const isMe = player.id === myPlayerId;
              return (
                <div
                  key={player.id}
                  className={`flex items-center justify-between p-3 rounded-xl border ${
                    isMe ? 'border-sky-500/30 bg-sky-500/5' : 'border-white/5 bg-white/[0.01]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {/* Color Dot */}
                    <div
                      className="w-4.5 h-4.5 rounded-full border border-black/20 shadow-sm"
                      style={{ backgroundColor: player.color }}
                    />
                    <span className="font-semibold text-white/90">
                      {player.name} {isMe && <span className="text-white/40 font-normal text-xs">(You)</span>}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {player.host && (
                      <span className="flex items-center gap-1 text-[10px] font-bold text-yellow-400 bg-yellow-400/10 border border-yellow-400/20 px-2 py-0.5 rounded-full uppercase tracking-wider">
                        <Shield className="w-2.5 h-2.5" />
                        Host
                      </span>
                    )}
                    {player.disconnected && (
                      <span className="text-[10px] font-bold text-red-400 bg-red-400/10 border border-red-400/20 px-2 py-0.5 rounded-full uppercase tracking-wider">
                        Offline
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex gap-3 mt-2">
          <button
            onClick={onLeave}
            className="action-btn btn-secondary flex-1"
          >
            <LogOut className="w-4 h-4" />
            <span>Leave Lobby</span>
          </button>
          
          {isHost ? (
            <button
              onClick={onStartGame}
              disabled={playersList.length < 1}
              className="action-btn btn-primary flex-1 shadow-lg pulse-glow"
            >
              <Play className="w-4 h-4" />
              <span>Start Game</span>
            </button>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-white/40 text-center font-medium bg-white/5 border border-white/5 rounded-xl px-4">
              Waiting for Host to start...
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
