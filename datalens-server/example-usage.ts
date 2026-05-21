/**
 * Example: How to use @datalens/server in your Express app
 * 
 * This shows the complete integration with n8n workflows:
 * 1. texttosql.json - Converts natural language to SQL
 * 2. currentvizwflow.json - Generates visualization config
 */

import express from 'express';
import cors from 'cors';
import { createDataLensHandler } from './src';

const app = express();
app.use(cors());
app.use(express.json());

// Initialize DataLens handler
const dataLens = createDataLensHandler({
  // Your PostgreSQL database
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    database: process.env.DB_NAME || 'your_database',
  },
  
  // Tables to expose (whitelist for security)
  schema: [
    {
      name: 'orders',
      description: 'Customer orders with amounts and dates',
      columns: [
        { name: 'order_id', description: 'Unique order identifier' },
        { name: 'customer_id', description: 'Reference to customer' },
        { name: 'amount', description: 'Order total in INR' },
        { name: 'order_date', description: 'When order was placed' },
      ],
    },
    {
      name: 'customers',
      description: 'Customer information',
      columns: [
        { name: 'customer_id', description: 'Unique customer identifier' },
        { name: 'name', description: 'Customer full name' },
        { name: 'email', description: 'Customer email address' },
        { name: 'region', description: 'Geographic region' },
      ],
    },
    {
      name: 'products',
      description: 'Product catalog',
      columns: [
        { name: 'product_id', description: 'Unique product identifier' },
        { name: 'name', description: 'Product name' },
        { name: 'category', description: 'Product category' },
        { name: 'price', description: 'Unit price in INR' },
      ],
    },
  ],
  
  // n8n webhook URLs
  n8nTextToSqlWebhook: process.env.N8N_TEXTTOSQL_WEBHOOK || 'http://localhost:5678/webhook/texttosql',
  n8nVizConfigWebhook: process.env.N8N_VIZ_WEBHOOK || 'http://localhost:5678/webhook/b07aec38-2667-4055-8735-6a04cebeca06',
  
  // Your customer ID (for multi-tenant setups)
  customerId: process.env.CUSTOMER_ID || 'customer_001',
  
  // Optional: Custom theme
  theme: {
    primaryColor: '#3B82F6',
    secondaryColor: '#10B981',
  },
});

// Main endpoint - receives natural language query, returns dashboard
app.post('/api/datalens/query', dataLens.expressHandler());

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'datalens-server' });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`🚀 DataLens Server running on port ${PORT}`);
  console.log(`📊 POST /api/datalens/query - Send natural language queries`);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('Shutting down...');
  await dataLens.close();
  process.exit(0);
});


/**
 * Example Request:
 * 
 * POST /api/datalens/query
 * {
 *   "query": "Show me total revenue by region and top 5 products",
 *   "chatHistory": [],
 *   "context": {
 *     "currentUserId": 123,
 *     "currentDate": "2025-12-15"
 *   }
 * }
 * 
 * 
 * Example Response:
 * 
 * {
 *   "success": true,
 *   "requestId": "abc-123-def",
 *   "dashboard": {
 *     "requestId": "abc-123-def",
 *     "totalVisualizations": 2,
 *     "visualizations": [
 *       {
 *         "questionIndex": 0,
 *         "question": "Total revenue by region",
 *         "vizType": "bar-chart",
 *         "config": {
 *           "type": "bar",
 *           "variant": "label",
 *           "title": "Revenue By Region",
 *           "xAxis": { "field": "region", "label": "Region" },
 *           "yAxis": { "field": "total_revenue", "label": "Total Revenue", "formatHint": "currency_inr" }
 *         },
 *         "data": [
 *           { "region": "North", "total_revenue": 125000 },
 *           { "region": "South", "total_revenue": 98000 },
 *           { "region": "East", "total_revenue": 87000 },
 *           { "region": "West", "total_revenue": 110000 }
 *         ],
 *         "columns": [
 *           { "name": "region", "type": "string" },
 *           { "name": "total_revenue", "type": "number" }
 *         ],
 *         "metadata": {
 *           "generatedAt": "2025-12-15T10:30:00Z",
 *           "hasData": true,
 *           "configVersion": "2.0",
 *           "aiUsed": true
 *         }
 *       },
 *       {
 *         "questionIndex": 1,
 *         "question": "Top 5 products",
 *         "vizType": "bar-chart",
 *         "config": { ... },
 *         "data": [ ... ],
 *         "columns": [ ... ],
 *         "metadata": { ... }
 *       }
 *     ],
 *     "generatedAt": "2025-12-15T10:30:01Z"
 *   }
 * }
 */
