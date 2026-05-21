import React from 'react';
import GlassCard from './GlassCard';
import { Sparkles } from 'lucide-react';

const Summary: React.FC = () => {
  return (
    <GlassCard className="mt-8 flex items-center gap-6 border-l-4 border-l-emerald-400">
      <div className="p-4 bg-emerald-500/20 rounded-full shrink-0 animate-pulse">
        <Sparkles className="w-6 h-6 text-emerald-400" />
      </div>
      <div>
        <h4 className="text-lg font-semibold text-white mb-1">Weekly Intelligence Summary</h4>
        <p className="text-gray-400 leading-relaxed max-w-3xl">
          Sales have surged by <span className="text-emerald-400 font-bold">12.5%</span> this week, driven primarily by strong weekend performance in the Electronics sector. However, inventory for Sports equipment is critically low (<span className="text-rose-400 font-bold">33% capacity</span>) and requires immediate restocking to maintain momentum.
        </p>
      </div>
    </GlassCard>
  );
};

export default Summary;