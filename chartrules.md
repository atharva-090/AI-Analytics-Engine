Of course. Here is the provided information organized into a clear, well-structured format using headings, lists, and code blocks for readability.

***

# Chart Configuration & Style Guide

This document outlines the standard configurations and display rules for various chart types used in our system.

---

## Global Axis & Label Rules
These rules apply to all chart types unless specified otherwise in a specific configuration.

### X-axis Label Handling
*   **If label length > threshold (e.g., 10–12 chars):**
    *   Truncate the label on the axis (e.g., `Jan…`, `Customer…`).
    *   Show the full, untruncated value in the tooltip only.
*   **If X-axis labels are large or dense:**
    *   Hide the Y-axis labels.
    *   Show only the X-axis labels to reduce clutter.

### Tooltip
The tooltip must always show:
*   Full X-axis label (untruncated)
*   Metric value(s)
*   Series name (for multi-series charts)

---

## Bar Chart Configurations

### 1. Heavy Bar Chart
**Use Case**
*   Visualizing large datasets.
*   Showing a trend or volume over many categories.

**Configuration**
```json
{
  "type": "bar",
  "variant": "heavy",
  "rowLimit": "10+",
  "xAxis": {
    "labelDensity": "divide-by-3-or-5",
    "truncate": true
  },
  "yAxis": {
    "visible": true
  },
  "legend": false,
  "annotations": false
}
```
**Rules**
*   X-axis labels are shown only at intervals (e.g., every 3rd or 5th label).
*   No supporting text is displayed below the chart.


### 2. Bar Chart (Label)
**Use Case**
*   Visualizing small datasets.
*   Enabling clear, direct comparison between categories.

**Configuration**
```json
{
  "type": "bar",
  "variant": "label",
  "rowLimit": "6–8",
  "xAxis": {
    "labels": "always-visible",
    "truncate": true
  },
  "yAxis": {
    "visible": true
  },
  "belowText": true
}
```
**Rules**
*   A chart heading is mandatory.
*   Supporting text below the chart is allowed and encouraged.
*   Ideal for summaries, highlights, or dashboards.

### 3. Bar Chart (Multiple)
**Use Case**
*   Comparing multiple metrics for each category.

**Configuration**
```json
{
  "type": "bar",
  "variant": "multi",
  "rowLimit": "6–8",
  "seriesLimit": "3–5",
  "totalBarsLimit": 15,
  "xAxis": {
    "truncate": true
  },
  "legend": true
}
```
**Rules**
*   Bars are grouped by category on the X-axis.
*   A hard cap on the total number of bars (e.g., 15) must be enforced to avoid clutter.

### 4. Bar Chart (Negative)
**Use Case**
*   Showing gains vs. losses.
*   Visualizing positive vs. negative contributions.

**Configuration**
```json
{
  "type": "bar",
  "variant": "negative",
  "rowLimit": "6–8",
  "baseline": 0,
  "colorRules": {
    "positive": "theme-positive",
    "negative": "theme-negative"
  }
}
```
**Rules**
*   A zero baseline must always be visible.
*   Color is used to communicate meaning (positive/negative) and is not decorative.
*   Supporting text is recommended for context.

---

## Line Chart Configurations

### 5. Heavy Line Chart
**Use Case**
*   Displaying dense time-series data.
*   Visualizing trends over long timelines.

**Configuration**
```json
{
  "type": "line",
  "variant": "heavy",
  "rowLimit": "30+",
  "xAxis": {
    "labelDensity": "divide-by-3-or-5"
  },
  "points": false,
  "grid": "light"
}
```
**Rules**
*   Individual data points (dots) are not shown on the line.
*   The focus is on the overall pattern, not exact values.
*   A tooltip is required to allow users to see precise values.

### 6. Line Chart (Dots)
**Use Case**
*   Visualizing small datasets where individual values are important.
*   Emphasizing specific data points in a narrative.

**Configuration**
```json
{
  "type": "line",
  "variant": "dots",
  "rowLimit": "6–8",
  "points": true,
  "pointSize": "medium",
  "belowText": true
}
```
**Rules**
*   Data points (dots) are always visible on the line.
*   Best for storytelling or highlighting key insights.
*   Supporting text below the chart is encouraged.

### 7. Line Chart (Multiple)
**Use Case**
*   Comparing trends across multiple metrics or series over time.

**Configuration**
```json
{
  "type": "line",
  "variant": "multi",
  "rowLimit": "8–45",
  "seriesLimit": "3–5",
  "points": false,
  "legend": true
}
```
**Rules**
*   Works well for both small and large datasets within the defined limits.
*   Color consistency for each series across different charts is critical.
*   A legend is mandatory.

---

## Pie & Donut Chart Configuration

### 8. Pie Chart – Donut with Text
**Use Case**
*   Showing composition or share of a total.
*   Displaying a KPI-style breakdown of a single metric.

**Configuration**
```json
{
  "type": "donut",
  "rowLimit": "6–8",
  "centerLabel": {
    "enabled": true,
    "metric": "total"
  },
  "legend": false,
  "tooltip": true
}
```
**Rules**
*   The center label (e.g., total count) is treated as the primary metric.
*   Avoid using with many small, unreadable slices.
*   The X-axis conceptually maps to the individual slices of the donut.