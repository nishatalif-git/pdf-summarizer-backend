import express from 'express';
import Book from '../models/Book.js';
import ReadingProgress from '../models/ReadingProgress.js';

const router = express.Router();

/**
 * Update reading progress
 */
router.post('/update', async (req, res, next) => {
  try {
    const { bookId, currentPage, scrollPosition } = req.body;

    if (!bookId) {
      return res.status(400).json({
        error: 'Missing required field',
        message: 'bookId is required'
      });
    }

    // Validate book exists
    const book = await Book.getById(bookId);
    if (!book) {
      return res.status(404).json({
        error: 'Book not found',
        message: `No book found with ID ${bookId}`
      });
    }

    // Validate page number if provided
    if (currentPage !== undefined) {
      if (currentPage < 1 || currentPage > book.total_pages) {
        return res.status(400).json({
          error: 'Invalid page number',
          message: `Page number must be between 1 and ${book.total_pages}`
        });
      }
    }

    // Update or create progress
    const progress = await ReadingProgress.upsert(
      bookId,
      currentPage || 1,
      scrollPosition || 0
    );

    res.json({
      message: 'Reading progress updated',
      progress
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Get reading progress for a book
 */
router.get('/book/:bookId', async (req, res, next) => {
  try {
    const { bookId } = req.params;

    const progress = await ReadingProgress.getByBookId(bookId);

    if (!progress) {
      return res.status(404).json({
        error: 'No progress found',
        message: `No reading progress found for book ${bookId}`,
        progress: {
          currentPage: 1,
          scrollPosition: 0
        }
      });
    }

    res.json(progress);
  } catch (error) {
    next(error);
  }
});

/**
 * Update current page
 */
router.post('/page', async (req, res, next) => {
  try {
    const { bookId, currentPage } = req.body;

    if (!bookId || currentPage === undefined) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'bookId and currentPage are required'
      });
    }

    const progress = await ReadingProgress.updatePage(bookId, currentPage);

    res.json({
      message: 'Page updated',
      progress
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Update scroll position
 */
router.post('/scroll', async (req, res, next) => {
  try {
    const { bookId, scrollPosition } = req.body;

    if (!bookId || scrollPosition === undefined) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'bookId and scrollPosition are required'
      });
    }

    const progress = await ReadingProgress.updateScrollPosition(bookId, scrollPosition);

    res.json({
      message: 'Scroll position updated',
      progress
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Delete reading progress for a book
 */
router.delete('/book/:bookId', async (req, res, next) => {
  try {
    const { bookId } = req.params;

    await ReadingProgress.deleteByBookId(bookId);

    res.json({
      message: 'Reading progress deleted',
      bookId
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Get all reading progress (for admin/stats)
 */
router.get('/all', async (req, res, next) => {
  try {
    const allProgress = await ReadingProgress.getAll();
    res.json(allProgress);
  } catch (error) {
    next(error);
  }
});

export default router;
