import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createDataLensHandler } from '../../datalens-server/src';
import config from '../datalens.config.json';

const app = express();
app.use(cors());
app.use(express.json());

// Initialize DataLens handler with config from JSON file
const datalens = createDataLensHandler({
  // Database config - use env vars or fallback to config file
  database: {
    host: process.env.DATALENS_DB_HOST || config.database.host,
    port: parseInt(process.env.DATALENS_DB_PORT || String(config.database.port)),
    user: process.env.DATALENS_DB_USER || config.database.user,
    password: process.env.DATALENS_DB_PASSWORD || config.database.password,
    database: process.env.DATALENS_DB_NAME || config.database.database,
  },
  
  // Schema from config file
  schema: config.tables,
  
  // n8n webhooks - use env vars or fallback to config file
  n8nTextToSqlWebhook: process.env.N8N_TEXTTOSQL_WEBHOOK || config.n8n.textToSqlWebhook,
  n8nVizConfigWebhook: process.env.N8N_VIZ_WEBHOOK || config.n8n.vizConfigWebhook,
  
  // Customer ID
  customerId: process.env.CUSTOMER_ID || config.customerId,
  
  // Theme from config file
  theme: config.theme,
});

// DataLens API endpoint
app.post('/api/datalens', datalens.expressHandler());

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ 
    status: 'ok',
    customerId: config.customerId,
    tablesConfigured: config.tables.length,
  });
});

// Get theme (for frontend to use)
app.get('/api/theme', (_req, res) => {
  res.json(config.theme);
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`\n${'='.repeat(50)}`);
  console.log(`🚀 DataLens Server`);
  console.log(`${'='.repeat(50)}`);
  console.log(`📊 API: http://localhost:${PORT}/api/datalens`);
  console.log(`❤️  Health: http://localhost:${PORT}/api/health`);
  console.log(`🎨 Theme: http://localhost:${PORT}/api/theme`);
  console.log(`${'='.repeat(50)}`);
  console.log(`📋 Customer: ${config.customerId}`);
  console.log(`📁 Tables: ${config.tables.length} configured`);
  console.log(`${'='.repeat(50)}\n`);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('Shutting down...');
  await datalens.close();
  process.exit(0);
});
