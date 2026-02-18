import express from 'express';
import Book from '../models/Book.js';
import Summary from '../models/Summary.js';
import Highlight from '../models/Highlight.js';
import summarizer from '../services/summarizer.js';

const router = express.Router();

/**
 * Generate summary for specific pages
 */
router.post('/generate', async (req, res, next) => {
  try {
    const { bookId, startPage, endPage, includeHighlights = true } = req.body;

    // Validate input
    if (!bookId || !startPage || !endPage) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'bookId, startPage, and endPage are required'
      });
    }

    // Get book to verify it exists and get file path
    const book = await Book.getById(bookId);
    if (!book) {
      return res.status(404).json({
        error: 'Book not found',
        message: `No book found with ID ${bookId}`
      });
    }

    // Validate page range
    if (startPage < 1 || endPage > book.total_pages || startPage > endPage) {
      return res.status(400).json({
        error: 'Invalid page range',
        message: `Page range must be between 1 and ${book.total_pages}`
      });
    }

    // Check if summary already exists
    const existingSummary = await Summary.getByPageRange(bookId, startPage, endPage);
    if (existingSummary) {
      // Return existing summary
      const highlights = await Highlight.getBySummaryId(existingSummary.id);
      return res.json({
        message: 'Summary already exists',
        summary: existingSummary,
        highlights
      });
    }

    // Generate new summary
    const result = await summarizer.generateForPages(
      bookId,
      book.file_path,
      startPage,
      endPage,
      includeHighlights
    );

    res.status(201).json({
      message: 'Summary generated successfully',
      summary: result.summary,
      highlights: result.highlights
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Generate summaries for entire book (batch)
 */
router.post('/generate-batch/:bookId', async (req, res, next) => {
  try {
    const { bookId } = req.params;
    const { batchSize = 1 } = req.body;

    // Get book to verify it exists
    const book = await Book.getById(bookId);
    if (!book) {
      return res.status(404).json({
        error: 'Book not found',
        message: `No book found with ID ${bookId}`
      });
    }

    // Start batch generation (this could be moved to a background job)
    // For now, we'll return immediately and process in background
    summarizer.generateForBook(bookId, book.file_path, book.total_pages, batchSize)
      .then(results => {
        console.log(`Batch summary generation completed for book ${bookId}`);
      })
      .catch(error => {
        console.error(`Batch summary generation failed for book ${bookId}:`, error);
      });

    res.json({
      message: 'Batch summary generation started',
      bookId,
      totalPages: book.total_pages
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Get all summaries for a book
 */
router.get('/book/:bookId', async (req, res, next) => {
  try {
    const { bookId } = req.params;
    const summaries = await Summary.getByBookId(bookId);

    // Get highlights for each summary
    const summariesWithHighlights = await Promise.all(
      summaries.map(async (summary) => {
        const highlights = await Highlight.getBySummaryId(summary.id);
        return {
          ...summary,
          highlights
        };
      })
    );

    res.json(summariesWithHighlights);
  } catch (error) {
    next(error);
  }
});

/**
 * Get summary status for a book
 */
router.get('/status/:bookId', async (req, res, next) => {
  try {
    const { bookId } = req.params;

    const book = await Book.getById(bookId);
    if (!book) {
      return res.status(404).json({
        error: 'Book not found',
        message: `No book found with ID ${bookId}`
      });
    }

    const status = await summarizer.getSummaryStatus(bookId, book.total_pages);
    res.json(status);
  } catch (error) {
    next(error);
  }
});

/**
 * Get highlights for a specific summary
 */
router.get('/:summaryId/highlights', async (req, res, next) => {
  try {
    const { summaryId } = req.params;
    const highlights = await Highlight.getBySummaryId(summaryId);
    res.json(highlights);
  } catch (error) {
    next(error);
  }
});

/**
 * Get summary by page range
 */
router.get('/range/:bookId/:startPage/:endPage', async (req, res, next) => {
  try {
    const { bookId, startPage, endPage } = req.params;

    const summary = await Summary.getByPageRange(
      bookId,
      parseInt(startPage),
      parseInt(endPage)
    );

    if (!summary) {
      return res.status(404).json({
        error: 'Summary not found',
        message: 'No summary found for the specified page range'
      });
    }

    const highlights = await Highlight.getBySummaryId(summary.id);

    res.json({
      summary,
      highlights
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Get summaries for a specific page
 */
router.get('/page/:bookId/:pageNumber', async (req, res, next) => {
  try {
    const { bookId, pageNumber } = req.params;

    const summaries = await Summary.getByPage(bookId, parseInt(pageNumber));

    // Get highlights for each summary
    const summariesWithHighlights = await Promise.all(
      summaries.map(async (summary) => {
        const highlights = await Highlight.getBySummaryId(summary.id);
        return {
          ...summary,
          highlights
        };
      })
    );

    res.json(summariesWithHighlights);
  } catch (error) {
    next(error);
  }
});

/**
 * Update a summary
 */
router.put('/:summaryId', async (req, res, next) => {
  try {
    const { summaryId } = req.params;
    const { summaryText } = req.body;

    if (!summaryText) {
      return res.status(400).json({
        error: 'Missing required field',
        message: 'summaryText is required'
      });
    }

    const summary = await Summary.update(summaryId, summaryText);

    res.json({
      message: 'Summary updated successfully',
      summary
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Delete a summary
 */
router.delete('/:summaryId', async (req, res, next) => {
  try {
    const { summaryId } = req.params;

    await Summary.delete(summaryId);

    res.json({
      message: 'Summary deleted successfully',
      id: summaryId
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Delete all summaries for a book
 */
router.delete('/book/:bookId', async (req, res, next) => {
  try {
    const { bookId } = req.params;

    await Summary.deleteByBookId(bookId);

    res.json({
      message: 'All summaries deleted successfully',
      bookId
    });
  } catch (error) {
    next(error);
  }
});

export default router;
