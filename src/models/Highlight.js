import { query } from '../config/database.js';

class Highlight {
  /**
   * Create a new highlight
   */
  static async create(highlightData) {
    const { bookId, summaryId, pageNumber, textSnippet, boundingBox, charStart, charEnd } = highlightData;
    const result = await query(
      `INSERT INTO highlights (book_id, summary_id, page_number, text_snippet, bounding_box, char_start, char_end)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        bookId,
        summaryId,
        pageNumber,
        textSnippet || null,
        boundingBox ? JSON.stringify(boundingBox) : null,
        charStart || null,
        charEnd || null
      ]
    );
    return result.rows[0];
  }

  /**
   * Get highlights by summary ID
   */
  static async getBySummaryId(summaryId) {
    const result = await query(
      `SELECT * FROM highlights WHERE summary_id = $1 ORDER BY page_number ASC`,
      [summaryId]
    );
    return result.rows;
  }

  /**
   * Get highlights by book ID
   */
  static async getByBookId(bookId) {
    const result = await query(
      `SELECT * FROM highlights WHERE book_id = $1 ORDER BY page_number ASC`,
      [bookId]
    );
    return result.rows;
  }

  /**
   * Get highlights by page number
   */
  static async getByPageNumber(bookId, pageNumber) {
    const result = await query(
      `SELECT * FROM highlights WHERE book_id = $1 AND page_number = $2`,
      [bookId, pageNumber]
    );
    return result.rows;
  }

  /**
   * Delete a highlight
   */
  static async delete(id) {
    const result = await query(
      `DELETE FROM highlights WHERE id = $1 RETURNING *`,
      [id]
    );
    return result.rows[0];
  }

  /**
   * Delete all highlights for a summary
   */
  static async deleteBySummaryId(summaryId) {
    const result = await query(
      `DELETE FROM highlights WHERE summary_id = $1 RETURNING *`,
      [summaryId]
    );
    return result.rows;
  }

  /**
   * Create multiple highlights in batch
   */
  static async createBatch(highlights) {
    if (highlights.length === 0) return [];

    const values = highlights.map((h, index) => {
      const baseIndex = index * 7;
      return `($${baseIndex + 1}, $${baseIndex + 2}, $${baseIndex + 3}, $${baseIndex + 4}, $${baseIndex + 5}, $${baseIndex + 6}, $${baseIndex + 7})`;
    }).join(', ');

    const flatParams = highlights.flatMap(h => [
      h.bookId,
      h.summaryId,
      h.pageNumber,
      h.textSnippet || null,
      h.boundingBox ? JSON.stringify(h.boundingBox) : null,
      h.charStart || null,
      h.charEnd || null
    ]);

    const result = await query(
      `INSERT INTO highlights (book_id, summary_id, page_number, text_snippet, bounding_box, char_start, char_end)
       VALUES ${values}
       RETURNING *`,
      flatParams
    );
    return result.rows;
  }
}

export default Highlight;
