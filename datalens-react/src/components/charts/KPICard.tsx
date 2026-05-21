import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Users,
  ShoppingCart,
  Star,
  Hash,
  Layers,
  MapPin,
  Award,
  Activity,
  Clock,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Target,
  Truck,
  BarChart2,
  type LucideIcon,
} from 'lucide-react';
import { cn, formatNumber } from '../../lib/utils';

// Icon mapping
const iconMap: Record<string, LucideIcon> = {
  'dollar-sign': DollarSign,
  'users': Users,
  'shopping-cart': ShoppingCart,
  'star': Star,
  'hash': Hash,
  'layers': Layers,
  'map-pin': MapPin,
  'award': Award,
  'activity': Activity,
  'clock': Clock,
  'check-circle': CheckCircle,
  'x-circle': XCircle,
  'alert-triangle': AlertTriangle,
  'target': Target,
  'truck': Truck,
  'trending-up': TrendingUp,
  'trending-down': TrendingDown,
  'bar-chart-2': BarChart2,
  'clipboard-list': ShoppingCart, // fallback
};

interface KPICardProps {
  data: Record<string, unknown>[];
  config: {
    type: string;
    cards?: Array<{
      title: string;
      valueField: string;
      valueFormat?: string;
      formatHint?: string;
      icon?: string;
      description?: string;
    }>;
  };
  className?: string;
}

export function KPICard({ data, config, className }: KPICardProps) {
  const cards = config?.cards || [];
  const row = (Array.isArray(data) && data.length > 0) ? data[0] : {};

  // If no cards configured, show nothing
  if (cards.length === 0) {
    return (
      <div className="p-4 text-center text-muted-foreground">
        No card configuration
      </div>
    );
  }

  return (
    <div className={cn('grid gap-4', className, {
      'grid-cols-1': cards.length === 1,
      'grid-cols-2': cards.length === 2,
      'grid-cols-3': cards.length >= 3,
    })}>
      {cards.map((card, index) => {
        const value = row[card.valueField];
        const Icon = iconMap[card.icon || 'bar-chart-2'] || BarChart2;
        
        return (
          <div
            key={index}
            className="datalens-card p-6"
          >
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <p className="text-sm font-medium text-muted-foreground">
                  {card.title}
                </p>
                <p className="text-2xl font-bold text-foreground mt-1">
                  {value !== undefined && value !== null 
                    ? formatNumber(Number(value), card.formatHint)
                    : '—'}
                </p>
                {card.description && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {card.description}
                  </p>
                )}
              </div>
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                <Icon className="h-5 w-5 text-primary" />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Info card variant - displays detailed info with multiple fields
interface InfoCardProps {
  data: Record<string, unknown>[];
  config: {
    type: string;
    cards?: Array<{
      title: string;
      labelField?: string;
      valueField: string;
      valueFormat?: string;
      formatHint?: string;
      secondaryField?: string;
      secondaryFormatHint?: string;
      tertiaryField?: string;
      icon?: string;
      description?: string;
    }>;
  };
  className?: string;
}

export function InfoCard({ data, config, className }: InfoCardProps) {
  const cards = config?.cards || [];
  const row = (Array.isArray(data) && data.length > 0) ? data[0] : {};

  if (cards.length === 0) {
    return (
      <div className="p-4 text-center text-muted-foreground">
        No card configuration
      </div>
    );
  }

  return (
    <div className={cn('grid gap-4', className, {
      'grid-cols-1': cards.length === 1,
      'grid-cols-2': cards.length >= 2,
    })}>
      {cards.map((card, index) => {
        const Icon = iconMap[card.icon || 'bar-chart-2'] || BarChart2;
        const mainValue = row[card.valueField];
        const secondaryValue = card.secondaryField ? row[card.secondaryField] : null;
        const tertiaryValue = card.tertiaryField ? row[card.tertiaryField] : null;
        
        return (
          <div key={index} className="datalens-card p-6">
            <div className="flex items-start gap-4">
              <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Icon className="h-6 w-6 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-muted-foreground mb-1">
                  {card.title}
                </p>
                <p className="text-xl font-bold text-foreground">
                  {mainValue !== undefined && mainValue !== null 
                    ? formatNumber(mainValue, card.formatHint)
                    : '—'}
                </p>
                {secondaryValue !== undefined && secondaryValue !== null && (
                  <p className="text-sm text-muted-foreground mt-1">
                    {formatNumber(secondaryValue, card.secondaryFormatHint)}
                  </p>
                )}
                {tertiaryValue !== undefined && tertiaryValue !== null && (
                  <p className="text-lg font-semibold text-primary mt-1">
                    {formatNumber(tertiaryValue, 'currency_inr')}
                  </p>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Multiple cards variant - each row is a separate card
interface MultipleCardsProps {
  data: Record<string, unknown>[];
  config: {
    type: string;
    variant?: string;
    title: string;
    cardCount?: number;
    cardStructure?: {
      titleField: string;
      valueField: string;
      valueFormatHint?: string;
      secondaryField?: string;
      secondaryFormatHint?: string;
    };
    defaultIcon?: string;
    layout?: 'horizontal' | 'grid';
  };
  className?: string;
}

export function MultipleCards({ data, config, className }: MultipleCardsProps) {
  const structure = config?.cardStructure || {
    titleField: 'name',
    valueField: 'value',
  };
  const Icon = iconMap[config?.defaultIcon || 'bar-chart-2'] || BarChart2;
  
  // Safety check for data
  const safeData = Array.isArray(data) ? data : [];
  
  if (safeData.length === 0) {
    return (
      <div className="p-4 text-center text-muted-foreground">
        No data available
      </div>
    );
  }

  return (
    <div className={cn('grid gap-4', className, {
      'grid-cols-1 sm:grid-cols-2': config?.layout === 'horizontal' || safeData.length <= 2,
      'grid-cols-2 lg:grid-cols-3': safeData.length > 2,
    })}>
      {safeData.map((row, index) => {
        const titleValue = row?.[structure.titleField];
        const mainValue = row?.[structure.valueField];
        
        return (
          <div key={index} className="datalens-card p-4">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Icon className="h-4 w-4 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">
                  {String(titleValue ?? '')}
                </p>
                <p className="text-lg font-bold text-foreground">
                  {mainValue !== undefined && mainValue !== null
                    ? formatNumber(Number(mainValue), structure.valueFormatHint)
                    : '—'}
                </p>
                {structure.secondaryField && row?.[structure.secondaryField] !== undefined && (
                  <p className="text-xs text-muted-foreground">
                    {formatNumber(Number(row[structure.secondaryField]), structure.secondaryFormatHint)}
                  </p>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
