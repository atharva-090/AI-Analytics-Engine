import type { CSSProperties } from 'react';
import type { CardVisual } from '../types';
import * as LucideIcons from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import './Card.css';

export interface CardProps {
  visual: CardVisual;
}

/**
 * Card component for inline rendering within chat messages
 * Displays title, value, subtitle, icon with trend-based styling
 * Requirements: 9.2
 */
export function Card({ visual }: CardProps) {
  const { title, value, subtitle, icon, trend, color } = visual;

  // Get the icon component dynamically from lucide-react
  const IconComponent = getIconComponent(icon);

  // Determine trend class for styling
  const trendClass = `datalens-card-trend-${trend}`;

  // Use the color from visual config for all color-related styling
  // This ensures theme colors are properly applied per Requirements 10.2
  const cardStyle: CSSProperties = {
    borderLeftColor: color,
  };

  const iconStyle: CSSProperties = {
    backgroundColor: color,
  };

  const valueStyle: CSSProperties = {
    color: color,
  };

  return (
    <div className={`datalens-card ${trendClass}`} style={cardStyle}>
      <div className="datalens-card-header">
        {IconComponent && (
          <div className="datalens-card-icon" style={iconStyle}>
            <IconComponent size={20} />
          </div>
        )}
        <div className="datalens-card-title">{title}</div>
      </div>
      <div className="datalens-card-value" style={valueStyle}>
        {value}
      </div>
      {subtitle && <div className="datalens-card-subtitle">{subtitle}</div>}
      <div className="datalens-card-trend-indicator">
        {trend === 'up' && <TrendUpIndicator color={color} />}
        {trend === 'down' && <TrendDownIndicator color={color} />}
        {trend === 'neutral' && <TrendNeutralIndicator color={color} />}
      </div>
    </div>
  );
}

/**
 * Get Lucide icon component by name
 * Converts icon name to PascalCase and looks up in lucide-react exports
 */
function getIconComponent(iconName: string): LucideIcon | null {
  if (!iconName) return null;

  // Convert kebab-case or snake_case to PascalCase
  const pascalCase = iconName
    .split(/[-_]/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('');

  // Look up the icon in lucide-react exports
  const icons = LucideIcons as unknown as Record<string, LucideIcon>;
  const icon = icons[pascalCase];
  return icon || null;
}

interface TrendIndicatorProps {
  color: string;
}

function TrendUpIndicator({ color }: TrendIndicatorProps) {
  return (
    <span className="datalens-trend-indicator" style={{ color }}>
      <LucideIcons.TrendingUp size={14} />
    </span>
  );
}

function TrendDownIndicator({ color }: TrendIndicatorProps) {
  return (
    <span className="datalens-trend-indicator" style={{ color }}>
      <LucideIcons.TrendingDown size={14} />
    </span>
  );
}

function TrendNeutralIndicator({ color }: TrendIndicatorProps) {
  return (
    <span className="datalens-trend-indicator" style={{ color }}>
      <LucideIcons.Minus size={14} />
    </span>
  );
}
