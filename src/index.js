import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import booksRouter from './routes/books.js';
import summariesRouter from './routes/summaries.js';
import progressRouter from './routes/progress.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// API Routes
app.use('/api/books', booksRouter);
app.use('/api/summaries', summariesRouter);
app.use('/api/progress', progressRouter);

// API info endpoint
app.get('/api', (req, res) => {
  res.json({
    message: 'PDF Learning App API',
    version: '1.0.0',
    endpoints: {
      books: {
        upload: 'POST /api/books/upload',
        getAll: 'GET /api/books',
        getById: 'GET /api/books/:id',
        getPage: 'GET /api/books/:id/pages/:page',
        getPageCount: 'GET /api/books/:id/page-count',
        delete: 'DELETE /api/books/:id',
        getFile: 'GET /api/books/:id/file'
      },
      summaries: {
        generate: 'POST /api/summaries/generate',
        generateBatch: 'POST /api/summaries/generate-batch/:bookId',
        getByBook: 'GET /api/summaries/book/:bookId',
        getStatus: 'GET /api/summaries/status/:bookId',
        getHighlights: 'GET /api/summaries/:summaryId/highlights',
        getByRange: 'GET /api/summaries/range/:bookId/:startPage/:endPage',
        getByPage: 'GET /api/summaries/page/:bookId/:pageNumber',
        update: 'PUT /api/summaries/:summaryId',
        delete: 'DELETE /api/summaries/:summaryId',
        deleteByBook: 'DELETE /api/summaries/book/:bookId'
      },
      progress: {
        update: 'POST /api/progress/update',
        getByBook: 'GET /api/progress/book/:bookId',
        updatePage: 'POST /api/progress/page',
        updateScroll: 'POST /api/progress/scroll',
        delete: 'DELETE /api/progress/book/:bookId',
        getAll: 'GET /api/progress/all'
      }
    }
  });
});

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

// Start server
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════════╗
║           PDF Learning App - Backend Server               ║
╠════════════════════════════════════════════════════════════╣
║  Server running on: http://localhost:${PORT}                ║
║  Environment: ${process.env.NODE_ENV || 'development'}                      ║
║  API Documentation: http://localhost:${PORT}/api             ║
╚════════════════════════════════════════════════════════════╝
  `);
  console.log('Available endpoints:');
  console.log('  POST   /api/books/upload          - Upload a PDF book');
  console.log('  GET    /api/books                 - Get all books');
  console.log('  GET    /api/books/:id             - Get book details');
  console.log('  POST   /api/summaries/generate    - Generate summary');
  console.log('  GET    /api/summaries/book/:id    - Get book summaries');
  console.log('  POST   /api/progress/update       - Update reading progress');
  console.log('  GET    /api/progress/book/:id     - Get reading progress');
  console.log('');
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received: closing HTTP server');
  process.exit(0);
});

export default app;
