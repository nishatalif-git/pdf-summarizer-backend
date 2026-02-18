import express from 'express';
import upload from '../middleware/upload.js';
import Book from '../models/Book.js';
import fileStorage from '../services/file-storage.js';
import pdfParser from '../services/pdf-parser.js';
import summarizer from '../services/summarizer.js';

const router = express.Router();

/**
 * Upload a new PDF book
 */
router.post('/upload', upload.single('pdf'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: 'No file uploaded',
        message: 'Please upload a PDF file'
      });
    }

    const filePath = req.file.path;
    const filename = req.file.originalname;
    const fileSize = req.file.size;

    // Extract PDF metadata
    const metadata = await pdfParser.getMetadata(filePath);

    // Get title from metadata or use filename
    let title = filename;
    if (metadata.info && metadata.info.Title) {
      title = metadata.info.Title;
    }

    // Create book entry in database
    const book = await Book.create({
      title: title,
      filename: filename,
      filePath: filePath,
      totalPages: metadata.totalPages,
      fileSize: fileSize
    });

    // Optionally generate initial summary for first few pages
    // This can be done in background
    summarizer.generateForPages(book.id, filePath, 1, Math.min(3, metadata.totalPages), true)
      .then(() => console.log(`Initial summary generated for book ${book.id}`))
      .catch(err => console.error('Failed to generate initial summary:', err));

    res.status(201).json({
      message: 'Book uploaded successfully',
      book: {
        id: book.id,
        title: book.title,
        filename: book.filename,
        totalPages: book.total_pages,
        fileSize: book.file_size,
        uploadDate: book.upload_date
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Get all books
 */
router.get('/', async (req, res, next) => {
  try {
    const books = await Book.getAll();
    res.json(books);
  } catch (error) {
    next(error);
  }
});

/**
 * Get a specific book by ID
 */
router.get('/:id', async (req, res, next) => {
  try {
    const book = await Book.getById(req.params.id);
    if (!book) {
      return res.status(404).json({
        error: 'Book not found',
        message: `No book found with ID ${req.params.id}`
      });
    }

    // Update last accessed time
    await Book.updateLastAccessed(req.params.id);

    res.json(book);
  } catch (error) {
    next(error);
  }
});

/**
 * Get a specific page from a book (text content)
 */
router.get('/:id/pages/:page', async (req, res, next) => {
  try {
    const book = await Book.getById(req.params.id);
    if (!book) {
      return res.status(404).json({
        error: 'Book not found',
        message: `No book found with ID ${req.params.id}`
      });
    }

    const pageNumber = parseInt(req.params.page);
    if (pageNumber < 1 || pageNumber > book.total_pages) {
      return res.status(400).json({
        error: 'Invalid page number',
        message: `Page number must be between 1 and ${book.total_pages}`
      });
    }

    // Extract page details with text positions
    const pageDetails = await pdfParser.extractPageDetails(book.file_path, pageNumber);

    res.json(pageDetails);
  } catch (error) {
    next(error);
  }
});

/**
 * Get page count for a book
 */
router.get('/:id/page-count', async (req, res, next) => {
  try {
    const book = await Book.getById(req.params.id);
    if (!book) {
      return res.status(404).json({
        error: 'Book not found',
        message: `No book found with ID ${req.params.id}`
      });
    }

    res.json({
      totalPages: book.total_pages
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Delete a book
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const book = await Book.getById(req.params.id);
    if (!book) {
      return res.status(404).json({
        error: 'Book not found',
        message: `No book found with ID ${req.params.id}`
      });
    }

    // Delete file from filesystem
    await fileStorage.deleteFile(book.file_path);

    // Delete book from database (cascade will delete summaries, highlights, progress)
    await Book.delete(req.params.id);

    res.json({
      message: 'Book deleted successfully',
      id: req.params.id
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Get book file for download/streaming
 */
router.get('/:id/file', async (req, res, next) => {
  try {
    const book = await Book.getById(req.params.id);
    if (!book) {
      return res.status(404).json({
        error: 'Book not found',
        message: `No book found with ID ${req.params.id}`
      });
    }

    // Check if file exists
    if (!fileStorage.fileExists(book.file_path)) {
      return res.status(404).json({
        error: 'File not found',
        message: 'The PDF file for this book could not be found'
      });
    }

    // Send file
    res.sendFile(book.file_path, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${book.filename}"`
      }
    });
  } catch (error) {
    next(error);
  }
});

export default router;
