import pdfParser from './pdf-parser.js';
import aiService from '../config/ai-service.js';
import Summary from '../models/Summary.js';
import Highlight from '../models/Highlight.js';

class Summarizer {
  /**
   * Generate summary for a single page range
   */
  async generateForPages(bookId, filePath, startPage, endPage, includeHighlights = true) {
    try {
      // Extract text from the pages
      const text = await pdfParser.extractTextFromPages(filePath, startPage, endPage);

      if (!text || text.trim().length === 0) {
        throw new Error('No text found in the specified pages');
      }

      // Generate summary using AI
      const result = await aiService.generateSummary(
        text,
        startPage,
        endPage,
        { includeHighlights }
      );

      // Save summary to database
      const summary = await Summary.create({
        bookId,
        pageStart: startPage,
        pageEnd: endPage,
        summaryText: result.summary
      });

      // Process highlights if available
      if (includeHighlights && result.highlights && result.highlights.length > 0) {
        const highlightsToSave = result.highlights.map(h => ({
          bookId,
          summaryId: summary.id,
          pageNumber: h.pageNumber,
          textSnippet: h.originalText || h.point,
          boundingBox: h.bbox || null,
          charStart: null,
          charEnd: null
        }));

        await Highlight.createBatch(highlightsToSave);
      }

      return {
        summary,
        highlights: result.highlights || []
      };
    } catch (error) {
      console.error(`Error generating summary for pages ${startPage}-${endPage}:`, error);
      throw error;
    }
  }

  /**
   * Generate summaries for entire book in batches
   */
  async generateForBook(bookId, filePath, totalPages, batchSize = 1, onProgress) {
    const results = [];

    // Process pages in batches
    for (let start = 1; start <= totalPages; start += batchSize) {
      const end = Math.min(start + batchSize - 1, totalPages);

      try {
        const result = await this.generateForPages(bookId, filePath, start, end, true);
        results.push(result);

        if (onProgress) {
          onProgress({
            current: end,
            total: totalPages,
            batchStart: start,
            batchEnd: end
          });
        }

        // Small delay to avoid overwhelming the AI service
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (error) {
        console.error(`Failed to generate summary for pages ${start}-${end}:`, error);
        results.push({
          error: error.message,
          pageStart: start,
          pageEnd: end
        });
      }
    }

    return results;
  }

  /**
   * Regenerate a specific summary
   */
  async regenerateSummary(summaryId) {
    try {
      // Get the summary to find book and page range
      const summary = await Summary.getById(summaryId);
      if (!summary) {
        throw new Error('Summary not found');
      }

      // Note: We'd need the Book model to get file path
      // For now, return the existing summary
      return summary;
    } catch (error) {
      console.error('Error regenerating summary:', error);
      throw error;
    }
  }

  /**
   * Check if a summary exists for a page range
   */
  async hasSummary(bookId, pageStart, pageEnd) {
    const summary = await Summary.getByPageRange(bookId, pageStart, pageEnd);
    return !!summary;
  }

  /**
   * Get summary status for a book (which pages have summaries)
   */
  async getSummaryStatus(bookId, totalPages) {
    const summaries = await Summary.getByBookId(bookId);

    const coveredRanges = summaries.map(s => ({
      start: s.page_start,
      end: s.page_end
    }));

    const uncoveredRanges = [];
    let currentStart = 1;

    for (const range of coveredRanges.sort((a, b) => a.start - b.start)) {
      if (range.start > currentStart) {
        uncoveredRanges.push({
          start: currentStart,
          end: range.start - 1
        });
      }
      currentStart = Math.max(currentStart, range.end + 1);
    }

    if (currentStart <= totalPages) {
      uncoveredRanges.push({
        start: currentStart,
        end: totalPages
      });
    }

    return {
      totalSummaries: summaries.length,
      coveredRanges,
      uncoveredRanges,
      totalPages,
      coveragePercent: Math.round(
        (coveredRanges.reduce((acc, r) => acc + (r.end - r.start + 1), 0) / totalPages) * 100
      )
    };
  }
}

export default new Summarizer();
