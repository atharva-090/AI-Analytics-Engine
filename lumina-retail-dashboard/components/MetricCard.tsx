import React from 'react';
import { MetricData } from '../types';
import GlassCard from './GlassCard';
import { TrendingUp, TrendingDown } from 'lucide-react';

interface MetricCardProps {
  data: MetricData;
}

const MetricCard: React.FC<MetricCardProps> = ({ data }) => {
  return (
    <GlassCard className="group">
      <div className="flex justify-between items-start mb-4">
        <div>
          <p className="text-sm font-medium text-gray-400 mb-1 tracking-wide uppercase">{data.title}</p>
          <h3 className="text-3xl font-bold text-white tracking-tight group-hover:scale-105 transition-transform origin-left duration-300">
            {data.value}
          </h3>
        </div>
        <div className="p-3 bg-white/5 rounded-xl border border-white/5 shadow-inner group-hover:bg-white/10 transition-colors">
          {data.icon}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className={`flex items-center text-sm font-semibold ${data.isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
          {data.isPositive ? <TrendingUp className="w-4 h-4 mr-1" /> : <TrendingDown className="w-4 h-4 mr-1" />}
          {data.isPositive ? '↑' : '↓'} 
        </span>
        <span className="text-sm text-gray-500">{data.trend}</span>
      </div>
    </GlassCard>
  );
};

export default MetricCard;