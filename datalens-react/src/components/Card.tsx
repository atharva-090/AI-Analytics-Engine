import type { CSSProperties } from 'react';
import type { CardVisual } from '../types';
import * as LucideIcons from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface CardProps {
  visual: CardVisual;
}

export function Card({ visual }: CardProps) {
  const { title, value, subtitle, icon, trend, color } = visual;
  const IconComponent = getIconComponent(icon);

  const styles: Record<string, CSSProperties> = {
    card: {
      position: 'relative',
      overflow: 'hidden',
      background: 'rgba(255, 255, 255, 0.03)',
      backdropFilter: 'blur(20px)',
      borderRadius: '16px',
      border: '1px solid rgba(255, 255, 255, 0.08)',
      padding: '20px',
      height: '100%',
      minHeight: '140px',
      transition: 'all 0.3s ease',
      cursor: 'default',
    },
    glossOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: '50%',
      background: 'linear-gradient(to bottom, rgba(255,255,255,0.05), transparent)',
      pointerEvents: 'none',
    },
    content: {
      position: 'relative',
      zIndex: 10,
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
    },
    header: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: '16px',
    },
    iconWrapper: {
      padding: '12px',
      background: `linear-gradient(135deg, ${color}20, ${color}10)`,
      borderRadius: '12px',
      border: `1px solid ${color}30`,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    },
    titleSection: {
      flex: 1,
    },
    title: {
      fontSize: '12px',
      fontWeight: 500,
      color: 'rgba(148, 163, 184, 0.8)',
      textTransform: 'uppercase',
      letterSpacing: '0.5px',
      marginBottom: '4px',
    },
    value: {
      fontSize: '32px',
      fontWeight: 700,
      color: '#ffffff',
      letterSpacing: '-0.5px',
      lineHeight: 1.2,
    },
    subtitle: {
      fontSize: '13px',
      color: 'rgba(148, 163, 184, 0.6)',
      marginTop: '8px',
    },
    trendContainer: {
      marginTop: 'auto',
      paddingTop: '12px',
      display: 'flex',
      alignItems: 'center',
      gap: '6px',
    },
    trendBadge: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: '4px',
      padding: '4px 10px',
      borderRadius: '20px',
      fontSize: '12px',
      fontWeight: 600,
      background:
        trend === 'up'
          ? 'rgba(16, 185, 129, 0.15)'
          : trend === 'down'
          ? 'rgba(239, 68, 68, 0.15)'
          : 'rgba(148, 163, 184, 0.15)',
      color:
        trend === 'up'
          ? '#10b981'
          : trend === 'down'
          ? '#ef4444'
          : '#94a3b8',
      border: `1px solid ${
        trend === 'up'
          ? 'rgba(16, 185, 129, 0.3)'
          : trend === 'down'
          ? 'rgba(239, 68, 68, 0.3)'
          : 'rgba(148, 163, 184, 0.3)'
      }`,
    },
  };

  return (
    <div style={styles.card}>
      <div style={styles.glossOverlay} />
      <div style={styles.content}>
        <div style={styles.header}>
          <div style={styles.titleSection}>
            <div style={styles.title}>{title}</div>
            <div style={styles.value}>{value}</div>
            {subtitle && <div style={styles.subtitle}>{subtitle}</div>}
          </div>
          {IconComponent && (
            <div style={styles.iconWrapper}>
              <IconComponent size={22} color={color} />
            </div>
          )}
        </div>
        <div style={styles.trendContainer}>
          <span style={styles.trendBadge}>
            {trend === 'up' && <LucideIcons.TrendingUp size={14} />}
            {trend === 'down' && <LucideIcons.TrendingDown size={14} />}
            {trend === 'neutral' && <LucideIcons.Minus size={14} />}
            {trend === 'up' ? 'Trending up' : trend === 'down' ? 'Trending down' : 'Stable'}
          </span>
        </div>
      </div>
    </div>
  );
}

function getIconComponent(iconName: string): LucideIcon | null {
  if (!iconName) return null;
  const pascalCase = iconName
    .split(/[-_]/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('');
  const icons = LucideIcons as unknown as Record<string, LucideIcon>;
  return icons[pascalCase] || null;
}
