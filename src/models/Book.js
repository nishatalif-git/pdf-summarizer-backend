import { query } from '../config/database.js';

class Book {
  /**
   * Create a new book entry
   */
  static async create(bookData) {
    const { title, filename, filePath, totalPages, fileSize } = bookData;
    const result = await query(
      `INSERT INTO books (title, filename, file_path, total_pages, file_size)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [title, filename, filePath, totalPages, fileSize]
    );
    return result.rows[0];
  }

  /**
   * Get all books
   */
  static async getAll() {
    const result = await query(
      `SELECT * FROM books ORDER BY upload_date DESC`
    );
    return result.rows;
  }

  /**
   * Get book by ID
   */
  static async getById(id) {
    const result = await query(
      `SELECT * FROM books WHERE id = $1`,
      [id]
    );
    return result.rows[0];
  }

  /**
   * Update book's last accessed time
   */
  static async updateLastAccessed(id) {
    const result = await query(
      `UPDATE books SET last_accessed = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
      [id]
    );
    return result.rows[0];
  }

  /**
   * Delete a book
   */
  static async delete(id) {
    const result = await query(
      `DELETE FROM books WHERE id = $1 RETURNING *`,
      [id]
    );
    return result.rows[0];
  }

  /**
   * Get book by filename
   */
  static async getByFilename(filename) {
    const result = await query(
      `SELECT * FROM books WHERE filename = $1`,
      [filename]
    );
    return result.rows[0];
  }
}

export default Book;
