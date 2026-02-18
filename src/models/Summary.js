import { query, getClient } from '../config/database.js';

class Summary {
  /**
   * Create a new summary
   */
  static async create(summaryData) {
    const { bookId, pageStart, pageEnd, summaryText } = summaryData;
    const result = await query(
      `INSERT INTO summaries (book_id, page_start, page_end, summary_text)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (book_id, page_start, page_end)
       DO UPDATE SET summary_text = $4
       RETURNING *`,
      [bookId, pageStart, pageEnd, summaryText]
    );
    return result.rows[0];
  }

  /**
   * Get all summaries for a book
   */
  static async getByBookId(bookId) {
    const result = await query(
      `SELECT * FROM summaries WHERE book_id = $1 ORDER BY page_start ASC`,
      [bookId]
    );
    return result.rows;
  }

  /**
   * Get a specific summary by page range
   */
  static async getByPageRange(bookId, pageStart, pageEnd) {
    const result = await query(
      `SELECT * FROM summaries WHERE book_id = $1 AND page_start = $2 AND page_end = $3`,
      [bookId, pageStart, pageEnd]
    );
    return result.rows[0];
  }

  /**
   * Get summaries for a specific page
   */
  static async getByPage(bookId, pageNumber) {
    const result = await query(
      `SELECT * FROM summaries
       WHERE book_id = $1 AND $2 >= page_start AND $2 <= page_end
       ORDER BY page_start ASC`,
      [bookId, pageNumber]
    );
    return result.rows;
  }

  /**
   * Update a summary
   */
  static async update(id, summaryText) {
    const result = await query(
      `UPDATE summaries SET summary_text = $1 WHERE id = $2 RETURNING *`,
      [summaryText, id]
    );
    return result.rows[0];
  }

  /**
   * Delete a summary
   */
  static async delete(id) {
    const result = await query(
      `DELETE FROM summaries WHERE id = $1 RETURNING *`,
      [id]
    );
    return result.rows[0];
  }

  /**
   * Delete all summaries for a book
   */
  static async deleteByBookId(bookId) {
    const result = await query(
      `DELETE FROM summaries WHERE book_id = $1 RETURNING *`,
      [bookId]
    );
    return result.rows;
  }

  /**
   * Create a summary with highlights in a transaction
   */
  static async createWithHighlights(summaryData, highlights) {
    const client = await getClient();
    try {
      await client.query('BEGIN');

      // Create the summary
      const summaryResult = await client.query(
        `INSERT INTO summaries (book_id, page_start, page_end, summary_text)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (book_id, page_start, page_end)
         DO UPDATE SET summary_text = $4
         RETURNING *`,
        [summaryData.bookId, summaryData.pageStart, summaryData.pageEnd, summaryData.summaryText]
      );
      const summary = summaryResult.rows[0];

      // Delete existing highlights for this summary
      await client.query(
        `DELETE FROM highlights WHERE summary_id = $1`,
        [summary.id]
      );

      // Insert new highlights
      for (const highlight of highlights) {
        await client.query(
          `INSERT INTO highlights (book_id, summary_id, page_number, text_snippet, bounding_box, char_start, char_end)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            summaryData.bookId,
            summary.id,
            highlight.pageNumber,
            highlight.textSnippet || null,
            highlight.boundingBox ? JSON.stringify(highlight.boundingBox) : null,
            highlight.charStart || null,
            highlight.charEnd || null
          ]
        );
      }

      await client.query('COMMIT');
      return summary;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}

export default Summary;
