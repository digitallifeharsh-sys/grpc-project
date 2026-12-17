import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { testConnection } from './config/database.js';
import { createRateLimitTable } from './models/rateLimitModel.js';
import { startGrpcServer } from './grpc/rateLimitGrpcServer.js';
import authRoutes from './routes/authRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => res.redirect('/dashboard'));
app.use('/api/auth', authRoutes);
app.use('/', dashboardRoutes);

app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ success: false, message: 'Internal server error' });
});

const port = Number(process.env.PORT || 3000);

try {
  await testConnection();
  await createRateLimitTable();
  await startGrpcServer();
  app.listen(port, () => {
    console.log(`HTTP Dashboard running at http://localhost:${port}`);
  });
} catch (error) {
  console.error('Application startup failed:', error.message);
  process.exit(1);
}
