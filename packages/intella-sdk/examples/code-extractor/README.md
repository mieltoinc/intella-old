# Code Extractor Utility Example

This example demonstrates how to use the code extractor utility functions to extract code blocks from LLM responses in markdown format.

## Functions

### `extractCodeBlocks(text, options?)`

Extracts all code blocks from markdown text. Returns an array of `CodeBlock` objects or code strings.

**Options:**
- `languages?: string[]` - Filter by specific language(s) (case-insensitive)
- `codeOnly?: boolean` - Return only code strings instead of full objects
- `includeFullMatch?: boolean` - Include the full match including fences
- `customWrapper?: { start: string; end: string }` - Use custom wrapper strings instead of default ``` markers

### `extractCodeBlock(text, language?)`

Extracts the first code block from markdown text. Optionally filter by language.

### `extractCode(text, language?)`

Extracts the code content from the first code block as a string. Optionally filter by language.

## Usage Examples

```typescript
import { extractCodeBlocks, extractCodeBlock, extractCode } from '@intella/sdk';

const markdown = `
Here's some code:
\`\`\`typescript
const x = 1;
\`\`\`

And a command:
\`\`\`bash
npm install
\`\`\`
`;

// Extract all code blocks
const blocks = extractCodeBlocks(markdown);
// Returns: [
//   { language: 'typescript', code: 'const x = 1;' },
//   { language: 'bash', code: 'npm install' }
// ]

// Extract only TypeScript blocks
const tsBlocks = extractCodeBlocks(markdown, { languages: ['typescript'] });

// Extract only code strings
const codeStrings = extractCodeBlocks(markdown, { codeOnly: true });
// Returns: ['const x = 1;', 'npm install']

// Extract first block
const firstBlock = extractCodeBlock(markdown);
// Returns: { language: 'typescript', code: 'const x = 1;' }

// Extract code string only
const code = extractCode(markdown, 'bash');
// Returns: 'npm install'

// Using custom wrapper
const customMarkdown = '<code>typescript\nconst x = 1;\n</code>';
const customBlocks = extractCodeBlocks(customMarkdown, {
  customWrapper: { start: '<code>', end: '</code>' }
});
// Returns: [{ language: 'typescript', code: 'const x = 1;' }]
```

## Running the Example

```bash
# From the SDK root directory
npx tsx examples/code-extractor/example.ts
```
