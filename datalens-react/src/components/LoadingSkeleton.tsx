import type { CSSProperties } from 'react';

export function LoadingSkeleton() {
  const styles: Record<string, CSSProperties> = {
    container: {
      display: 'flex',
      flexDirection: 'column',
      gap: '16px',
    },
    row: {
      display: 'flex',
      gap: '16px',
    },
    card: {
      flex: 1,
      height: '140px',
      background: 'rgba(255, 255, 255, 0.03)',
      backdropFilter: 'blur(20px)',
      borderRadius: '16px',
      border: '1px solid rgba(255, 255, 255, 0.08)',
      padding: '20px',
      position: 'relative',
      overflow: 'hidden',
    },
    chart: {
      width: '100%',
      height: '280px',
      background: 'rgba(255, 255, 255, 0.03)',
      backdropFilter: 'blur(20px)',
      borderRadius: '16px',
      border: '1px solid rgba(255, 255, 255, 0.08)',
      padding: '20px',
      position: 'relative',
      overflow: 'hidden',
    },
    shimmer: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.05), transparent)',
      animation: 'shimmer 1.5s infinite',
    },
    line: {
      height: '12px',
      background: 'rgba(255, 255, 255, 0.08)',
      borderRadius: '6px',
      marginBottom: '12px',
    },
    lineShort: {
      width: '60%',
    },
    lineMedium: {
      width: '80%',
    },
    bigNumber: {
      height: '32px',
      width: '50%',
      background: 'rgba(255, 255, 255, 0.08)',
      borderRadius: '8px',
      marginTop: '8px',
    },
  };

  return (
    <div style={styles.container}>
      <style>{`
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>
      
      {/* Cards row */}
      <div style={styles.row}>
        <div style={styles.card}>
          <div style={styles.shimmer} />
          <div style={{ ...styles.line, ...styles.lineShort }} />
          <div style={styles.bigNumber} />
        </div>
        <div style={styles.card}>
          <div style={styles.shimmer} />
          <div style={{ ...styles.line, ...styles.lineShort }} />
          <div style={styles.bigNumber} />
        </div>
      </div>
      
      {/* Chart */}
      <div style={styles.chart}>
        <div style={styles.shimmer} />
        <div style={{ ...styles.line, ...styles.lineMedium }} />
        <div style={{ height: '200px', marginTop: '20px', display: 'flex', alignItems: 'flex-end', gap: '8px' }}>
          {[40, 65, 45, 80, 55, 70, 50].map((h, i) => (
            <div
              key={i}
              style={{
                flex: 1,
                height: `${h}%`,
                background: 'rgba(139, 92, 246, 0.2)',
                borderRadius: '4px 4px 0 0',
                animation: 'pulse 1.5s ease-in-out infinite',
                animationDelay: `${i * 0.1}s`,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
