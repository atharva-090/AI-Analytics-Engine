import type { CSSProperties } from 'react';
import type { TextVisual } from '../types';

export interface TextProps {
  visual: TextVisual;
}

export function Text({ visual }: TextProps) {
  const { title, content } = visual;

  const styles: Record<string, CSSProperties> = {
    container: {
      position: 'relative',
      overflow: 'hidden',
      background: 'rgba(255, 255, 255, 0.03)',
      backdropFilter: 'blur(20px)',
      borderRadius: '16px',
      border: '1px solid rgba(255, 255, 255, 0.08)',
      borderLeft: '4px solid #10b981',
      padding: '20px',
      height: '100%',
      minHeight: '80px',
    },
    glossOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: '50%',
      background: 'linear-gradient(to bottom, rgba(255,255,255,0.03), transparent)',
      pointerEvents: 'none',
    },
    content: {
      position: 'relative',
      zIndex: 10,
      display: 'flex',
      alignItems: 'flex-start',
      gap: '16px',
    },
    iconWrapper: {
      padding: '12px',
      background: 'rgba(16, 185, 129, 0.15)',
      borderRadius: '12px',
      flexShrink: 0,
    },
    textContent: {
      flex: 1,
    },
    title: {
      fontSize: '15px',
      fontWeight: 600,
      color: '#ffffff',
      marginBottom: '8px',
    },
    text: {
      fontSize: '14px',
      color: 'rgba(148, 163, 184, 0.9)',
      lineHeight: 1.7,
      whiteSpace: 'pre-wrap',
    },
  };

  return (
    <div style={styles.container}>
      <div style={styles.glossOverlay} />
      <div style={styles.content}>
        <div style={styles.iconWrapper}>
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#10b981"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 2L2 7l10 5 10-5-10-5z" />
            <path d="M2 17l10 5 10-5" />
            <path d="M2 12l10 5 10-5" />
          </svg>
        </div>
        <div style={styles.textContent}>
          {title && <div style={styles.title}>{title}</div>}
          <div style={styles.text}>{content}</div>
        </div>
      </div>
    </div>
  );
}
