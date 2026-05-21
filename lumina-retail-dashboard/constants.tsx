import React from 'react';
import { MetricData, SalesDataPoint, InventoryDataPoint } from './types';
import { DollarSign, ShoppingBag, AlertTriangle } from 'lucide-react';

export const SALES_DATA: SalesDataPoint[] = [
  { name: 'Mon', revenue: 4200, orders: 120 },
  { name: 'Tue', revenue: 3800, orders: 110 },
  { name: 'Wed', revenue: 5100, orders: 145 },
  { name: 'Thu', revenue: 4800, orders: 135 },
  { name: 'Fri', revenue: 6500, orders: 190 },
  { name: 'Sat', revenue: 8200, orders: 240 },
  { name: 'Sun', revenue: 7400, orders: 210 },
];

export const INVENTORY_DATA: InventoryDataPoint[] = [
  { category: 'Electronics', stock: 120, capacity: 200 },
  { category: 'Apparel', stock: 340, capacity: 400 },
  { category: 'Home', stock: 85, capacity: 150 },
  { category: 'Beauty', stock: 210, capacity: 250 },
  { category: 'Sports', stock: 60, capacity: 180 },
];

export const METRICS: MetricData[] = [
  {
    title: 'Total Revenue',
    value: '$42,590',
    trend: '+12.5% from last week',
    isPositive: true,
    icon: <DollarSign className="w-6 h-6 text-emerald-400" />,
  },
  {
    title: 'Active Orders',
    value: '1,245',
    trend: '+8.2% from last week',
    isPositive: true,
    icon: <ShoppingBag className="w-6 h-6 text-blue-400" />,
  },
  {
    title: 'Low Stock Alerts',
    value: '23 Items',
    trend: '-2.1% from last week',
    isPositive: false, // In this context, negative trend might be good, but let's treat "red" as attention needed for the metric itself
    icon: <AlertTriangle className="w-6 h-6 text-amber-400" />,
  },
];
