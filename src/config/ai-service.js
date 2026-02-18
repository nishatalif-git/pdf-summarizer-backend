import axios from "axios";

class AIService {
  constructor() {
    this.apiURL =
      process.env.AI_SERVICE_URL ||
      "https://open.bigmodel.cn/api/paas/v4/chat/completions";
    this.apiKey = process.env.AI_API_KEY;
    this.model = process.env.AI_MODEL || "glm-4";
  }

  /**
   * Generate a summary for the given text
   * @param {string} text - The text to summarize
   * @param {number} pageStart - Starting page number
   * @param {number} pageEnd - Ending page number
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} - Summary response with text and highlights
   */
  async generateSummary(text, pageStart, pageEnd, options = {}) {
    try {
      const systemPrompt = `You are an expert assistant that creates clear, structured summaries of PDF content.
When summarizing:
1. Capture the main ideas and key points
2. Preserve important details and examples
3. Maintain the logical flow of the content
4. Use clear headings and bullet points when appropriate
5. Include page references in your summary`;

      const userPrompt = options.includeHighlights
        ? `Summarize the following content from pages ${pageStart}-${pageEnd}.

For each key point in your summary, identify the corresponding text location.
Return your response in this JSON format:
{
  "summary": "Your structured summary here with page references...",
  "highlights": [
    {
      "point": "Brief description of the key point",
      "originalText": "The exact text snippet from the original content",
      "pageNumber": ${pageStart}
    }
  ]
}

Content to summarize:
${text}`
        : `Summarize the following content from pages ${pageStart}-${pageEnd}.

Content to summarize:
${text}`;

      const response = await axios.post(
        this.apiURL,
        {
          model: this.model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          temperature: 0.7,
          max_tokens: 8000,
        },
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${this.apiKey}`,
          },
          timeout: 60000, // 60 second timeout
        },
      );

      console.log("Z.ai API Response:", JSON.stringify(response.data, null, 2));

      const content = response.data.choices[0].message.content;
      console.log("Raw content:", content);

      // Try to parse as JSON if includeHighlights is true
      if (options.includeHighlights) {
        try {
          // First, try to strip markdown code blocks
          let cleanContent = content
            .replace(/```json\n?/g, "")
            .replace(/```\n?/g, "")
            .trim();

          // Then try to parse as JSON directly
          const parsed = JSON.parse(cleanContent);
          console.log("Successfully parsed JSON response");
          return parsed;
        } catch (e) {
          console.warn("Failed to parse AI response as JSON:", e.message);
          // Fallback: try regex extraction
          try {
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              return JSON.parse(jsonMatch[0]);
            }
          } catch (e2) {
            console.warn(
              "Regex extraction also failed, returning as plain text",
            );
          }
        }
      }

      // Return plain summary if JSON parsing fails or not requested
      return { summary: content, highlights: [] };
    } catch (error) {
      console.error("AI Service Error:", error.response?.data || error.message);
      throw new Error(`Failed to generate summary: ${error.message}`);
    }
  }

  /**
   * Generate summaries for multiple page ranges in batch
   * @param {Array} batches - Array of {text, pageStart, pageEnd} objects
   * @returns {Promise<Array>} - Array of summary results
   */
  async generateBatchSummaries(batches, onProgress) {
    const results = [];
    for (let i = 0; i < batches.length; i++) {
      const batch = batches[i];
      try {
        const result = await this.generateSummary(
          batch.text,
          batch.pageStart,
          batch.pageEnd,
          { includeHighlights: true },
        );
        results.push({
          pageStart: batch.pageStart,
          pageEnd: batch.pageEnd,
          ...result,
        });
        if (onProgress) {
          onProgress(i + 1, batches.length);
        }
      } catch (error) {
        console.error(
          `Failed to summarize pages ${batch.pageStart}-${batch.pageEnd}:`,
          error,
        );
        results.push({
          pageStart: batch.pageStart,
          pageEnd: batch.pageEnd,
          summary: `[Error generating summary: ${error.message}]`,
          highlights: [],
        });
      }
    }
    return results;
  }

  /**
   * Extract key terms from text
   * @param {string} text - Text to analyze
   * @returns {Promise<Array>} - Array of key terms
   */
  async extractKeyTerms(text) {
    try {
      const response = await axios.post(
        this.apiURL,
        {
          model: this.model,
          messages: [
            {
              role: "system",
              content:
                "Extract key terms and concepts from the given text. Return as a JSON array of strings.",
            },
            {
              role: "user",
              content: `Extract key terms from:\n${text.substring(0, 1000)}`,
            },
          ],
          temperature: 0.3,
        },
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${this.apiKey}`,
          },
        },
      );

      const content = response.data.choices[0].message.content;
      try {
        return JSON.parse(content);
      } catch {
        return content.split("\n").filter((t) => t.trim());
      }
    } catch (error) {
      console.error("Failed to extract key terms:", error);
      return [];
    }
  }
}

export default new AIService();
