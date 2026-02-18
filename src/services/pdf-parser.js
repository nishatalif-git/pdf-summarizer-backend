import fs from 'fs';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

class PDFParser {
  /**
   * Load PDF document
   */
  async loadDocument(filePath) {
    const dataBuffer = fs.readFileSync(filePath);
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(dataBuffer) });
    return await loadingTask.promise;
  }

  /**
   * Extract basic metadata from PDF
   */
  async getMetadata(filePath) {
    const doc = await this.loadDocument(filePath);

    return {
      totalPages: doc.numPages,
      info: {},
      metadata: {}
    };
  }

  /**
   * Extract text from specific page range using pdfjs-dist
   */
  async extractTextFromPages(filePath, startPage, endPage) {
    const doc = await this.loadDocument(filePath);
    const pageTexts = [];

    for (let i = startPage; i <= endPage; i++) {
      try {
        const page = await doc.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items
          .map(item => item.str)
          .join(' ')
          .trim();

        if (pageText) {
          pageTexts.push(`--- Page ${i} ---\n${pageText}`);
        } else {
          pageTexts.push(`--- Page ${i} ---\n[No text content found - this page may contain only images]`);
        }
      } catch (error) {
        console.error(`Error extracting text from page ${i}:`, error);
        pageTexts.push(`--- Page ${i} ---\n[Error reading page: ${error.message}]`);
      }
    }

    const result = pageTexts.join('\n\n');

    // Check if we got any actual text (not just error messages)
    const actualText = pageTexts.filter(t =>
      !t.includes('[No text content found') && !t.includes('[Error reading page')
    );

    if (actualText.length === 0) {
      throw new Error(
        `No text found in pages ${startPage}-${endPage}. These pages may contain only images/scanned content that requires OCR.`
      );
    }

    return result;
  }

  /**
   * Extract text from a single page with details
   */
  async extractPageDetails(filePath, pageNumber) {
    const doc = await this.loadDocument(filePath);
    const page = await doc.getPage(pageNumber);
    const textContent = await page.getTextContent();
    const viewport = page.getViewport({ scale: 1.0 });

    const pageText = textContent.items
      .map(item => item.str)
      .join(' ')
      .trim();

    return {
      pageNumber,
      text: pageText,
      width: viewport.width,
      height: viewport.height,
      items: textContent.items.map(item => ({
        str: item.str,
        transform: item.transform,
        width: item.width,
        height: item.height,
        fontName: item.fontName
      }))
    };
  }

  /**
   * Get page count
   */
  async getPageCount(filePath) {
    const doc = await this.loadDocument(filePath);
    return doc.numPages;
  }

  /**
   * Extract all text from PDF
   */
  async extractAllText(filePath) {
    const doc = await this.loadDocument(filePath);
    const allText = [];

    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map(item => item.str)
        .join(' ')
        .trim();
      allText.push(pageText);
    }

    return allText.join('\n\n');
  }

  /**
   * Extract text with position information for highlighting
   */
  async extractTextWithPositions(filePath, pageNumber) {
    const doc = await this.loadDocument(filePath);
    const page = await doc.getPage(pageNumber);
    const textContent = await page.getTextContent();
    const viewport = page.getViewport({ scale: 1.0 });

    let charIndex = 0;
    const positions = [];
    const linePositions = [];

    // Group items by Y position to identify lines
    const linesMap = new Map();
    textContent.items.forEach((item) => {
      const y = Math.round(item.transform[5]);
      if (!linesMap.has(y)) {
        linesMap.set(y, []);
      }
      linesMap.get(y).push(item);
    });

    // Sort lines by Y position (top to bottom)
    const sortedYPositions = Array.from(linesMap.keys()).sort((a, b) => b - a);

    sortedYPositions.forEach((y, lineIdx) => {
      const lineItems = linesMap.get(y);
      // Sort items by X position (left to right)
      lineItems.sort((a, b) => a.transform[4] - b.transform[4]);

      const lineText = lineItems.map(item => item.str).join(' ');
      const lineStart = charIndex;

      linePositions.push({
        y: y,
        text: lineText,
        charStart: lineStart,
        charEnd: lineStart + lineText.length
      });

      // Add character positions
      lineItems.forEach((item) => {
        const itemText = item.str;
        for (let i = 0; i < itemText.length; i++) {
          positions.push({
            charStart: charIndex,
            charEnd: charIndex + 1,
            x: item.transform[4] + (i * (item.width || 6)),
            y: y,
            width: item.width || 6,
            height: item.height || 12,
            text: itemText[i]
          });
          charIndex++;
        }
        charIndex++; // For space
      });
    });

    const fullText = textContent.items
      .map(item => item.str)
      .join(' ')
      .trim();

    return {
      pageNumber,
      fullText,
      positions,
      lines: linePositions,
      viewport: {
        width: viewport.width,
        height: viewport.height
      }
    };
  }
}

export default new PDFParser();
