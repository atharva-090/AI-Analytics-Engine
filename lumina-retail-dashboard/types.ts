import React from 'react';

export interface MetricData {
  title: string;
  value: string;
  trend: string;
  isPositive: boolean;
  icon: React.ReactNode;
}

export interface SalesDataPoint {
  name: string;
  revenue: number;
  orders: number;
}

export interface InventoryDataPoint {
  category: string;
  stock: number;
  capacity: number;
}