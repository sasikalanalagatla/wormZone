import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import type { Score } from '../services/api';
import { Trophy, RefreshCw } from 'lucide-react';

export const Leaderboard: React.FC = () => {
  const [scores, setScores] = useState<Score[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchScores = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await api.getLeaderboard();
      setScores(data);
    } catch (err: any) {
      setError('Failed to load leaderboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScores();
  }, []);

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    } catch (e) {
      return '';
    }
  };

  return (
    <div className="glass-panel p-6 w-full max-w-md h-[400px] flex flex-col">
      <div className="flex justify-between items-center mb-4 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <Trophy className="text-yellow-400 w-6 h-6" />
          <h2 className="text-xl font-bold tracking-tight">Global Top 10</h2>
        </div>
        <button
          onClick={fetchScores}
          className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition-all"
          title="Refresh"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {loading ? (
        <div className="flex-1 flex items-center justify-center text-white/50 text-sm">
          Loading scores...
        </div>
      ) : error ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-2">
          <div className="text-red-400 text-sm">{error}</div>
          <button onClick={fetchScores} className="action-btn btn-secondary py-2 px-4 text-xs">
            Retry
          </button>
        </div>
      ) : scores.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-white/40 text-sm">
          No records yet. Be the first!
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto pr-1 space-y-2">
          {scores.map((score, index) => {
            const isTop3 = index < 3;
            const rankColors = [
              'text-yellow-400 bg-yellow-400/10 border-yellow-400/30',
              'text-gray-300 bg-gray-300/10 border-gray-300/30',
              'text-amber-600 bg-amber-600/10 border-amber-600/30',
            ];
            
            return (
              <div
                key={score.id}
                className="flex items-center justify-between p-3 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-all"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border ${
                      isTop3
                        ? rankColors[index]
                        : 'text-white/50 border-white/5 bg-white/5'
                    }`}
                  >
                    {index + 1}
                  </div>
                  <span className="font-semibold text-white/90 max-w-[150px] truncate">
                    {score.playerName}
                  </span>
                </div>

                <div className="flex items-center gap-4 text-right">
                  <div className="flex flex-col">
                    <span className="font-bold text-sm text-sky-400">{score.score} pts</span>
                    <span className="text-[10px] text-white/40">{formatDate(score.achievedAt)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
