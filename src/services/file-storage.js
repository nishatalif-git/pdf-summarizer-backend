import fs from 'fs';
import path from 'path';

const uploadDir = process.env.UPLOAD_DIR || './uploads';

class FileStorage {
  /**
   * Delete a file from the filesystem
   */
  async deleteFile(filePath) {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Error deleting file:', error);
      throw new Error(`Failed to delete file: ${error.message}`);
    }
  }

  /**
   * Check if a file exists
   */
  fileExists(filePath) {
    return fs.existsSync(filePath);
  }

  /**
   * Get file stats
   */
  getFileStats(filePath) {
    try {
      return fs.statSync(filePath);
    } catch (error) {
      return null;
    }
  }

  /**
   * Get upload directory
   */
  getUploadDir() {
    return uploadDir;
  }

  /**
   * Ensure upload directory exists
   */
  ensureUploadDir() {
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
  }

  /**
   * Get relative path from upload directory
   */
  getRelativePath(fullPath) {
    return path.relative(uploadDir, fullPath);
  }

  /**
   * Get full path from relative path
   */
  getFullPath(relativePath) {
    return path.join(uploadDir, relativePath);
  }
}

export default new FileStorage();
