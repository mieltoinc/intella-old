/**
 * Represents a code block extracted from markdown
 */
export interface CodeBlock {
  /** The language identifier (e.g., 'typescript', 'bash', 'python') */
  language: string;
  /** The code content without the markdown fences */
  code: string;
  /** The full match including fences (for reference) */
  fullMatch?: string;
}

/**
 * Options for extracting code blocks
 */
export interface ExtractCodeBlocksOptions {
  /** If true, only extract code blocks with the specified language(s) */
  languages?: string[];
  /** If true, return only the code content without language info */
  codeOnly?: boolean;
  /** If true, include the full match in the result */
  includeFullMatch?: boolean;
  /** Custom wrapper for code blocks */
  customWrapper?: {
    start: string;
    end: string;
  };
}

/**
 * Extracts code blocks from markdown text.
 * Handles multiple code blocks and returns an array of extracted blocks.
 *
 * @param text - The markdown text containing code blocks
 * @param options - Optional configuration for extraction
 * @returns Array of code blocks or code strings (if codeOnly is true)
 *
 * @example
 * ```typescript
 * const markdown = `
 * Here's some code:
 * \`\`\`typescript
 * const x = 1;
 * \`\`\`
 *
 * And a command:
 * \`\`\`bash
 * npm install
 * \`\`\`
 * `;
 *
 * const blocks = extractCodeBlocks(markdown);
 * // Returns:
 * // [
 * //   { language: 'typescript', code: 'const x = 1;' },
 * //   { language: 'bash', code: 'npm install' }
 * // ]
 *
 * const typescriptOnly = extractCodeBlocks(markdown, { languages: ['typescript'] });
 * const codeStrings = extractCodeBlocks(markdown, { codeOnly: true });
 *
 * // Using custom wrapper
 * const customMarkdown = '<code>typescript\nconst x = 1;\n</code>';
 * const customBlocks = extractCodeBlocks(customMarkdown, {
 *   customWrapper: { start: '<code>', end: '</code>' }
 * });
 * ```
 */
export function extractCodeBlocks(
  text: string,
  options: ExtractCodeBlocksOptions = {}
): CodeBlock[] | string[] {
  const {
    languages,
    codeOnly = false,
    includeFullMatch = false,
    customWrapper,
  } = options;

  // Determine the wrapper strings to use
  const startWrapper = customWrapper?.start ?? '```';
  const endWrapper = customWrapper?.end ?? '```';

  // Escape special regex characters in the wrapper strings
  const escapeRegex = (str: string): string => {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  };

  const escapedStart = escapeRegex(startWrapper);
  const escapedEnd = escapeRegex(endWrapper);

  // Build regex pattern: startWrapper language?\n?code\nendWrapper
  // Handles:
  // - Optional language identifier (with optional whitespace)
  // - Code blocks with or without newline after language
  // - Empty code blocks
  // - Code blocks without language
  // - Custom wrappers
  const codeBlockRegex = new RegExp(
    `${escapedStart}(\\w+)?\\s*\\n?([\\s\\S]*?)${escapedEnd}`,
    'g'
  );

  const blocks: CodeBlock[] = [];
  let match: RegExpExecArray | null;

  // Reset regex lastIndex to ensure we start from the beginning
  codeBlockRegex.lastIndex = 0;

  while ((match = codeBlockRegex.exec(text)) !== null) {
    const language = match[1] || '';
    const code = match[2]?.trim() || '';

    // Filter by language if specified
    if (languages && languages.length > 0) {
      const normalizedLanguage = language.toLowerCase();
      const normalizedLanguages = languages.map((lang) => lang.toLowerCase());
      if (!normalizedLanguages.includes(normalizedLanguage)) {
        continue;
      }
    }

    const codeBlock: CodeBlock = {
      language,
      code,
    };

    if (includeFullMatch) {
      codeBlock.fullMatch = match[0];
    }

    blocks.push(codeBlock);
  }

  // Return code strings only if requested
  if (codeOnly) {
    return blocks.map((block) => block.code);
  }

  return blocks;
}

/**
 * Extracts a single code block from markdown text.
 * Returns the first matching code block, or null if none found.
 *
 * @param text - The markdown text containing code blocks
 * @param language - Optional language filter (case-insensitive)
 * @returns The first matching code block, or null
 *
 * @example
 * ```typescript
 * const markdown = '```bash\nnpm install\n```';
 * const block = extractCodeBlock(markdown);
 * // Returns: { language: 'bash', code: 'npm install' }
 *
 * const tsBlock = extractCodeBlock(markdown, 'typescript');
 * // Returns: null (no typescript block found)
 * ```
 */
export function extractCodeBlock(
  text: string,
  language?: string
): CodeBlock | null {
  const options: ExtractCodeBlocksOptions = language
    ? { languages: [language] }
    : {};

  const blocks = extractCodeBlocks(text, options) as CodeBlock[];
  return blocks.length > 0 ? blocks[0] : null;
}

/**
 * Extracts code content from a single code block (without language info).
 * Returns the code string, or null if no code block found.
 *
 * @param text - The markdown text containing code blocks
 * @param language - Optional language filter (case-insensitive)
 * @returns The code content as a string, or null
 *
 * @example
 * ```typescript
 * const markdown = '```bash\nnpm install\n```';
 * const code = extractCode(markdown);
 * // Returns: 'npm install'
 * ```
 */
export function extractCode(
  text: string,
  language?: string
): string | null {
  const block = extractCodeBlock(text, language);
  return block ? block.code : null;
}
