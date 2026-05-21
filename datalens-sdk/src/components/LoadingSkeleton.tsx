import './LoadingSkeleton.css';

/**
 * LoadingSkeleton Component
 * Requirements: 3.3 - Display placeholder cards/charts during loading
 * 
 * Shows animated skeleton placeholders for cards and charts while
 * the query is being processed by the backend.
 */
export function LoadingSkeleton() {
  return (
    <div className="datalens-skeleton-container">
      {/* Card skeletons - typically shown in a row */}
      <div className="datalens-skeleton-row">
        <div className="datalens-skeleton-card">
          <div className="datalens-skeleton-card-icon"></div>
          <div className="datalens-skeleton-card-content">
            <div className="datalens-skeleton-line datalens-skeleton-title"></div>
            <div className="datalens-skeleton-line datalens-skeleton-value"></div>
            <div className="datalens-skeleton-line datalens-skeleton-subtitle"></div>
          </div>
        </div>
        <div className="datalens-skeleton-card">
          <div className="datalens-skeleton-card-icon"></div>
          <div className="datalens-skeleton-card-content">
            <div className="datalens-skeleton-line datalens-skeleton-title"></div>
            <div className="datalens-skeleton-line datalens-skeleton-value"></div>
            <div className="datalens-skeleton-line datalens-skeleton-subtitle"></div>
          </div>
        </div>
        <div className="datalens-skeleton-card">
          <div className="datalens-skeleton-card-icon"></div>
          <div className="datalens-skeleton-card-content">
            <div className="datalens-skeleton-line datalens-skeleton-title"></div>
            <div className="datalens-skeleton-line datalens-skeleton-value"></div>
            <div className="datalens-skeleton-line datalens-skeleton-subtitle"></div>
          </div>
        </div>
      </div>

      {/* Chart skeleton - full width */}
      <div className="datalens-skeleton-chart">
        <div className="datalens-skeleton-line datalens-skeleton-chart-title"></div>
        <div className="datalens-skeleton-chart-body">
          <div className="datalens-skeleton-chart-bars">
            <div className="datalens-skeleton-bar" style={{ height: '60%' }}></div>
            <div className="datalens-skeleton-bar" style={{ height: '80%' }}></div>
            <div className="datalens-skeleton-bar" style={{ height: '45%' }}></div>
            <div className="datalens-skeleton-bar" style={{ height: '90%' }}></div>
            <div className="datalens-skeleton-bar" style={{ height: '70%' }}></div>
          </div>
        </div>
      </div>
    </div>
  );
}
