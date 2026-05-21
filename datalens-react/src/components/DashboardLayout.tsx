import { Visualization, type VisualizationData } from './charts';
import { cn } from '../lib/utils';

interface DashboardLayoutProps {
  visualizations: VisualizationData[];
  className?: string;
}

// Visualization size categories
type VizSize = 'small' | 'medium' | 'large' | 'wide' | 'tall';

// Determine the size category of a visualization
function getVizSize(viz: VisualizationData): VizSize {
  const { vizType, data, config } = viz;
  const rowCount = data?.length || 0;

  // KPI cards are small
  if (vizType === 'kpi-card') {
    const cardCount = (config as any).cards?.length || 1;
    if (cardCount === 1) return 'small';
    if (cardCount <= 3) return 'medium';
    return 'wide';
  }

  // Info cards
  if (vizType === 'info-card') return 'small';

  // Multiple cards - depends on count
  if (vizType === 'multiple-cards') {
    if (rowCount <= 2) return 'medium';
    return 'wide';
  }

  // Tables are always wide
  if (vizType === 'table') return 'wide';

  // Pie/Donut charts are medium (square-ish)
  if (vizType === 'pie-chart') return 'medium';

  // Bar charts
  if (vizType === 'bar-chart' || vizType === 'multi-bar-chart') {
    const orientation = (config as any).orientation;
    if (orientation === 'horizontal' && rowCount > 5) return 'tall';
    if (rowCount > 8) return 'large';
    return 'medium';
  }

  // Line charts - wider for more data points
  if (vizType === 'line-chart' || vizType === 'multi-line-chart') {
    if (rowCount > 15) return 'wide';
    return 'large';
  }

  return 'medium';
}

// Calculate optimal layout based on visualization sizes
function calculateLayout(visualizations: VisualizationData[]): {
  layout: 'single' | 'two-col' | 'three-col' | 'mixed';
  items: Array<{
    viz: VisualizationData;
    size: VizSize;
    span: number; // 1, 2, or 3 columns
    order: number;
  }>;
} {
  if (visualizations.length === 0) {
    return { layout: 'single', items: [] };
  }

  const items = visualizations.map((viz, index) => ({
    viz,
    size: getVizSize(viz),
    span: 1,
    order: index,
  }));

  // Single visualization - always centered
  if (items.length === 1) {
    const size = items[0].size;
    items[0].span = size === 'small' ? 1 : size === 'wide' ? 3 : 2;
    return { layout: 'single', items };
  }

  // Two visualizations
  if (items.length === 2) {
    const [a, b] = items;
    
    // If both are small/medium, side by side
    if (['small', 'medium'].includes(a.size) && ['small', 'medium'].includes(b.size)) {
      return { layout: 'two-col', items };
    }
    
    // If one is wide, stack them
    if (a.size === 'wide' || b.size === 'wide') {
      items.forEach(item => item.span = 2);
      return { layout: 'two-col', items };
    }
    
    return { layout: 'two-col', items };
  }

  // Three visualizations
  if (items.length === 3) {
    const sizes = items.map(i => i.size);
    const hasWide = sizes.includes('wide');
    const smallCount = sizes.filter(s => s === 'small').length;

    // If there's a wide one, it takes full width
    if (hasWide) {
      items.forEach(item => {
        item.span = item.size === 'wide' ? 3 : 1;
      });
      // Put wide one first or last based on type
      const wideIndex = items.findIndex(i => i.size === 'wide');
      if (items[wideIndex].viz.vizType === 'table') {
        items[wideIndex].order = 99; // Tables go last
      }
      return { layout: 'three-col', items };
    }

    // If all small, three columns
    if (smallCount === 3) {
      return { layout: 'three-col', items };
    }

    // Mixed - use 2 column with one spanning
    items[0].span = 1;
    items[1].span = 1;
    items[2].span = 2;
    return { layout: 'two-col', items };
  }

  // Four or more visualizations
  // Group by size and arrange intelligently
  const smallItems = items.filter(i => i.size === 'small');
  const mediumItems = items.filter(i => ['medium', 'large'].includes(i.size));
  const wideItems = items.filter(i => i.size === 'wide');

  // Assign spans
  smallItems.forEach(i => i.span = 1);
  mediumItems.forEach(i => i.span = 1);
  wideItems.forEach(i => i.span = 2);

  // Reorder: KPI/info cards first, then charts, then tables
  const cardTypes = ['kpi-card', 'info-card', 'multiple-cards'];
  const chartTypes = ['bar-chart', 'multi-bar-chart', 'pie-chart', 'line-chart', 'multi-line-chart'];
  
  const reordered = [
    ...items.filter(i => cardTypes.includes(i.viz.vizType)),
    ...items.filter(i => chartTypes.includes(i.viz.vizType)),
    ...items.filter(i => i.viz.vizType === 'table'),
    // Include any other types that weren't matched above
    ...items.filter(i => !cardTypes.includes(i.viz.vizType) && !chartTypes.includes(i.viz.vizType) && i.viz.vizType !== 'table'),
  ].map((item, index) => ({ ...item, order: index }));

  return { layout: 'two-col', items: reordered };
}

export function DashboardLayout({ visualizations, className }: DashboardLayoutProps) {
  const { layout, items } = calculateLayout(visualizations);
  
  // Sort by order
  const sortedItems = [...items].sort((a, b) => a.order - b.order);

  // Single visualization - centered
  if (layout === 'single' && sortedItems.length === 1) {
    const item = sortedItems[0];
    return (
      <div className={cn('flex justify-center', className)}>
        <div className={cn(
          'w-full',
          item.size === 'small' && 'max-w-md',
          item.size === 'medium' && 'max-w-xl',
          item.size === 'large' && 'max-w-2xl',
          item.size === 'wide' && 'max-w-4xl',
        )}>
          <Visualization visualization={item.viz} />
        </div>
      </div>
    );
  }

  // Grid layout
  const gridCols = layout === 'three-col' ? 3 : 2;

  return (
    <div
      className={cn(
        'grid gap-6',
        gridCols === 2 && 'grid-cols-1 md:grid-cols-2',
        gridCols === 3 && 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3',
        className
      )}
    >
      {sortedItems.map((item, index) => (
        <div
          key={`${item.viz.questionIndex}-${index}`}
          className={cn(
            // Span classes
            item.span === 2 && 'md:col-span-2',
            item.span === 3 && 'md:col-span-2 lg:col-span-3',
            // Center single-span items in wide layouts
            item.span === 1 && sortedItems.length === 1 && 'md:col-start-1 md:col-end-2 justify-self-center max-w-xl w-full',
          )}
        >
          <Visualization visualization={item.viz} />
        </div>
      ))}
    </div>
  );
}

// Compact layout for chat messages (smaller, more condensed)
export function CompactDashboardLayout({ visualizations, className }: DashboardLayoutProps) {
  if (visualizations.length === 0) return null;

  // For compact view, simplify the layout
  if (visualizations.length === 1) {
    return (
      <div className={cn('max-w-2xl', className)}>
        <Visualization visualization={visualizations[0]} />
      </div>
    );
  }

  return (
    <div className={cn('grid gap-4 grid-cols-1 md:grid-cols-2', className)}>
      {visualizations.map((viz, index) => (
        <Visualization
          key={`${viz.questionIndex}-${index}`}
          visualization={viz}
          className={
            // Last item spans full width if odd count
            visualizations.length % 2 === 1 && index === visualizations.length - 1
              ? 'md:col-span-2 max-w-xl mx-auto w-full'
              : ''
          }
        />
      ))}
    </div>
  );
}
