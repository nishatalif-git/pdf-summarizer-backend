import { query } from '../config/database.js';

class ReadingProgress {
  /**
   * Create or update reading progress for a book
   */
  static async upsert(bookId, currentPage, scrollPosition) {
    const result = await query(
      `INSERT INTO reading_progress (book_id, current_page, scroll_position)
       VALUES ($1, $2, $3)
       ON CONFLICT (book_id)
       DO UPDATE SET
         current_page = $2,
         scroll_position = $3,
         last_read = CURRENT_TIMESTAMP
       RETURNING *`,
      [bookId, currentPage, scrollPosition]
    );
    return result.rows[0];
  }

  /**
   * Get reading progress for a book
   */
  static async getByBookId(bookId) {
    const result = await query(
      `SELECT * FROM reading_progress WHERE book_id = $1`,
      [bookId]
    );
    return result.rows[0];
  }

  /**
   * Update current page
   */
  static async updatePage(bookId, currentPage) {
    const result = await query(
      `UPDATE reading_progress
       SET current_page = $2, last_read = CURRENT_TIMESTAMP
       WHERE book_id = $1
       RETURNING *`,
      [bookId, currentPage]
    );
    return result.rows[0];
  }

  /**
   * Update scroll position
   */
  static async updateScrollPosition(bookId, scrollPosition) {
    const result = await query(
      `UPDATE reading_progress
       SET scroll_position = $2, last_read = CURRENT_TIMESTAMP
       WHERE book_id = $1
       RETURNING *`,
      [bookId, scrollPosition]
    );
    return result.rows[0];
  }

  /**
   * Delete progress for a book
   */
  static async deleteByBookId(bookId) {
    const result = await query(
      `DELETE FROM reading_progress WHERE book_id = $1 RETURNING *`,
      [bookId]
    );
    return result.rows[0];
  }

  /**
   * Get all reading progress (for admin/stats)
   */
  static async getAll() {
    const result = await query(
      `SELECT rp.*, b.title, b.filename
       FROM reading_progress rp
       JOIN books b ON rp.book_id = b.id
       ORDER BY rp.last_read DESC`
    );
    return result.rows;
  }
}

export default ReadingProgress;
