import { query } from './database.js';
import dotenv from 'dotenv';

dotenv.config();

async function fixFilePaths() {
  try {
    console.log('Checking books with incorrect file paths...');

    // Get all books
    const result = await query('SELECT id, title, file_path FROM books');
    const books = result.rows;

    console.log(`Found ${books.length} books`);

    for (const book of books) {
      const oldPath = book.file_path;

      // Check if path contains the old directory structure
      if (oldPath && oldPath.includes('G:\\Books\\backend\\uploads\\')) {
        const newPath = oldPath.replace('G:\\Books\\backend\\uploads\\', 'G:\\Books\\pdf-summarizer-backend\\uploads\\');

        console.log(`\nBook ID: ${book.id}`);
        console.log(`  Title: ${book.title}`);
        console.log(`  Old path: ${oldPath}`);
        console.log(`  New path: ${newPath}`);

        // Update the database
        await query(
          'UPDATE books SET file_path = $1 WHERE id = $2',
          [newPath, book.id]
        );
        console.log(`  ✓ Updated successfully`);
      } else {
        console.log(`\nBook ID: ${book.id} - ${book.title} (path OK)`);
      }
    }

    console.log('\n✓ File path fix completed!');
    process.exit(0);
  } catch (error) {
    console.error('Error fixing file paths:', error);
    process.exit(1);
  }
}

fixFilePaths();
