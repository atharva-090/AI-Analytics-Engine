import React from 'react';

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
}

const GlassCard: React.FC<GlassCardProps> = ({ children, className = '' }) => {
  return (
    <div className={`relative overflow-hidden bg-glass-100 backdrop-blur-xl border border-glass-border rounded-2xl shadow-xl transition-all duration-300 hover:bg-glass-200 hover:shadow-2xl hover:border-white/20 ${className}`}>
      {/* Glossy gradient overlay */}
      <div className="absolute top-0 left-0 right-0 h-1/2 bg-gradient-to-b from-white/5 to-transparent pointer-events-none" />
      {/* Inner content wrapper - Added h-full here */}
      <div className="relative z-10 p-6 h-full">
        {children}
      </div>
    </div>
  );
};

export default GlassCard;