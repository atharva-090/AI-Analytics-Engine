import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { INVENTORY_DATA } from '../constants';
import GlassCard from './GlassCard';

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-slate-900/90 backdrop-blur-md border border-slate-700 p-3 rounded-lg shadow-xl">
        <p className="text-gray-300 font-medium mb-2">{label}</p>
        <p className="text-violet-400 text-sm font-bold">
          Stock: {payload[0].value} units
        </p>
      </div>
    );
  }
  return null;
};

const InventoryChart: React.FC = () => {
  return (
    <GlassCard className="h-[400px]">
      <div className="flex flex-col h-full">
        <div className="mb-6 shrink-0">
          <h3 className="text-lg font-semibold text-white">Inventory By Category</h3>
          <p className="text-sm text-gray-400">Current Stock Levels</p>
        </div>
        <div className="flex-1 min-h-0 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart 
              data={INVENTORY_DATA} 
              layout="vertical" 
              barSize={32}
              margin={{ top: 0, right: 30, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" strokeOpacity={0.5} horizontal={true} vertical={false} />
              <XAxis type="number" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis 
                dataKey="category" 
                type="category" 
                stroke="#94a3b8" 
                fontSize={12} 
                tickLine={false} 
                axisLine={false} 
                width={80}
              />
              <Tooltip content={<CustomTooltip />} cursor={{fill: 'rgba(255,255,255,0.05)'}} />
              <Bar dataKey="stock" radius={[0, 4, 4, 0]}>
                {INVENTORY_DATA.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={index % 2 === 0 ? '#8b5cf6' : '#6366f1'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </GlassCard>
  );
};

export default InventoryChart;