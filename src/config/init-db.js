import dotenv from 'dotenv';
import { query } from './database.js';

dotenv.config();

const initDatabase = async () => {
  try {
    console.log('Initializing database...');

    // Create books table
    await query(`
      CREATE TABLE IF NOT EXISTS books (
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        filename VARCHAR(255) NOT NULL,
        file_path VARCHAR(500) NOT NULL,
        total_pages INTEGER NOT NULL,
        upload_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        last_accessed TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        file_size BIGINT
      );
    `);
    console.log('Books table created');

    // Create summaries table
    await query(`
      CREATE TABLE IF NOT EXISTS summaries (
        id SERIAL PRIMARY KEY,
        book_id INTEGER REFERENCES books(id) ON DELETE CASCADE,
        page_start INTEGER NOT NULL,
        page_end INTEGER NOT NULL,
        summary_text TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(book_id, page_start, page_end)
      );
    `);
    console.log('Summaries table created');

    // Create highlights table
    await query(`
      CREATE TABLE IF NOT EXISTS highlights (
        id SERIAL PRIMARY KEY,
        book_id INTEGER REFERENCES books(id) ON DELETE CASCADE,
        summary_id INTEGER REFERENCES summaries(id) ON DELETE CASCADE,
        page_number INTEGER NOT NULL,
        text_snippet TEXT,
        bounding_box JSONB,
        char_start INTEGER,
        char_end INTEGER
      );
    `);
    console.log('Highlights table created');

    // Create reading_progress table
    await query(`
      CREATE TABLE IF NOT EXISTS reading_progress (
        id SERIAL PRIMARY KEY,
        book_id INTEGER REFERENCES books(id) ON DELETE CASCADE UNIQUE,
        current_page INTEGER DEFAULT 1,
        scroll_position REAL DEFAULT 0,
        last_read TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('Reading progress table created');

    // Create indexes for better query performance
    await query(`
      CREATE INDEX IF NOT EXISTS idx_summaries_book_id ON summaries(book_id);
    `);
    await query(`
      CREATE INDEX IF NOT EXISTS idx_highlights_book_id ON highlights(book_id);
    `);
    await query(`
      CREATE INDEX IF NOT EXISTS idx_highlights_summary_id ON highlights(summary_id);
    `);
    await query(`
      CREATE INDEX IF NOT EXISTS idx_reading_progress_book_id ON reading_progress(book_id);
    `);
    console.log('Indexes created');

    console.log('Database initialization completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Database initialization failed:', error);
    process.exit(1);
  }
};

initDatabase();
