import React from 'react';
import { Award, ShieldAlert, Zap } from 'lucide-react';

export interface LobbyLeaderboardItem {
  playerId: string;
  name: string;
  score: number;
  isAlive: boolean;
}

interface GameOverlayProps {
  score: number;
  myPlayerId: string;
  leaderboard: LobbyLeaderboardItem[];
  isDisconnected: boolean;
  onExit: () => void;
}

export const GameOverlay: React.FC<GameOverlayProps> = ({
  score,
  myPlayerId,
  leaderboard,
  isDisconnected,
  onExit,
}) => {
  return (
    <div className="absolute inset-0 pointer-events-none select-none z-30 flex flex-col justify-between p-6">
      {/* Top Section */}
      <div className="flex justify-between items-start">
        {/* Score and Boost Tip */}
        <div className="flex flex-col gap-2 pointer-events-auto">
          <div className="glass-panel px-5 py-3 flex items-center gap-3">
            <Zap className="text-yellow-400 fill-yellow-400 w-5 h-5 animate-pulse" />
            <div>
              <div className="text-[10px] text-white/40 font-bold uppercase tracking-wider">Score</div>
              <div className="text-2xl font-black text-white">{score}</div>
            </div>
          </div>
          <div className="glass-panel px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-white/50 bg-black/60 flex items-center gap-1.5 border-white/5">
            <Zap className="w-3.5 h-3.5 text-yellow-500 fill-yellow-500" />
            Hold Left-Click to Speed Boost
          </div>
        </div>

        {/* Mini Leaderboard (Top Right) */}
        <div className="glass-panel px-5 py-4 w-60 bg-[#0d0e12]/80 border-white/5 pointer-events-auto">
          <div className="flex items-center gap-2 mb-3 pb-2 border-b border-white/10">
            <Award className="text-sky-400 w-4.5 h-4.5" />
            <span className="font-bold text-xs uppercase tracking-wider text-white/70">Match Leaderboard</span>
          </div>
          <div className="space-y-1.5">
            {leaderboard.map((item, index) => {
              const isMe = item.playerId === myPlayerId;
              return (
                <div
                  key={item.playerId}
                  className={`flex items-center justify-between text-xs py-0.5 ${
                    isMe ? 'text-sky-400 font-bold' : 'text-white/70'
                  } ${!item.isAlive ? 'opacity-40 line-through' : ''}`}
                >
                  <span className="truncate max-w-[140px]">
                    {index + 1}. {item.name}
                  </span>
                  <span className="font-semibold">{item.score}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Middle Connection Overlay */}
      {isDisconnected && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm pointer-events-auto">
          <div className="glass-panel p-6 max-w-sm text-center flex flex-col items-center gap-3 border-red-500/20 bg-red-500/5">
            <ShieldAlert className="w-12 h-12 text-red-500 animate-bounce" />
            <h3 className="text-lg font-bold text-red-400">Connection Lost</h3>
            <p className="text-xs text-white/60 leading-relaxed">
              Searching for host server. Attempting to reconnect...
            </p>
          </div>
        </div>
      )}

      {/* Bottom Section */}
      <div className="flex justify-between items-end">
        <button
          onClick={onExit}
          className="action-btn btn-secondary py-2 px-4 text-xs font-bold pointer-events-auto"
        >
          Exit Game
        </button>
        <div className="text-[10px] text-white/30 font-bold uppercase tracking-widest">
          Worm.Zone Clone
        </div>
      </div>
    </div>
  );
};
