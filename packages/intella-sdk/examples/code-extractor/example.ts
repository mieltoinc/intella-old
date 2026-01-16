/**
 * Code Extractor Utility Example
 * 
 * This example demonstrates how to use the code extractor utility
 * to extract code blocks from LLM responses in markdown format.
 */

import {
  extractCodeBlocks,
  extractCodeBlock,
  extractCode,
  type CodeBlock,
} from '../../src/index';

async function main() {
  // Example markdown text with multiple code blocks
  const markdownText = `
Here's a TypeScript example:

\`\`\`typescript
function greet(name: string): string {
  return \`Hello, \${name}!\`;
}
\`\`\`

And here's a bash command:

\`\`\`bash
npm install @intella/sdk
\`\`\`

Finally, some Python code:

\`\`\`python
def calculate_sum(a, b):
    return a + b
\`\`\`
  `;

  console.log('=== Example 1: Extract All Code Blocks ===\n');
  const allBlocks = extractCodeBlocks(markdownText) as CodeBlock[];
  console.log(`Found ${allBlocks.length} code blocks:\n`);
  allBlocks.forEach((block, index) => {
    console.log(`Block ${index + 1}:`);
    console.log(`  Language: ${block.language || '(none)'}`);
    console.log(`  Code:\n${block.code}\n`);
  });

  console.log('\n=== Example 2: Extract Only TypeScript Blocks ===\n');
  const tsBlocks = extractCodeBlocks(markdownText, {
    languages: ['typescript'],
  }) as CodeBlock[];
  console.log(`Found ${tsBlocks.length} TypeScript block(s):\n`);
  tsBlocks.forEach((block) => {
    console.log(`Language: ${block.language}`);
    console.log(`Code:\n${block.code}\n`);
  });

  console.log('\n=== Example 3: Extract Code Strings Only ===\n');
  const codeStrings = extractCodeBlocks(markdownText, {
    codeOnly: true,
  }) as string[];
  console.log(`Extracted ${codeStrings.length} code strings:\n`);
  codeStrings.forEach((code, index) => {
    console.log(`Code ${index + 1}:\n${code}\n`);
  });

  console.log('\n=== Example 4: Extract Single Code Block ===\n');
  const bashBlock = extractCodeBlock(markdownText, 'bash');
  if (bashBlock) {
    console.log('Found bash block:');
    console.log(`Language: ${bashBlock.language}`);
    console.log(`Code: ${bashBlock.code}\n`);
  }

  console.log('\n=== Example 5: Extract Code String Only ===\n');
  const pythonCode = extractCode(markdownText, 'python');
  if (pythonCode) {
    console.log('Python code:');
    console.log(pythonCode);
  }

  console.log('\n=== Example 6: Extract with Full Match ===\n');
  const blocksWithMatch = extractCodeBlocks(markdownText, {
    includeFullMatch: true,
  }) as CodeBlock[];
  console.log('First block with full match:');
  if (blocksWithMatch[0]?.fullMatch) {
    console.log(blocksWithMatch[0].fullMatch);
  }

  // Example: Using with LLM response
  console.log('\n=== Example 7: Real-world Usage with LLM Response ===\n');
  const llmResponse = `
I'll help you create a function. Here's the code:

\`\`\`typescript
export function add(a: number, b: number): number {
  return a + b;
}
\`\`\`

You can test it with:

\`\`\`bash
npm test
\`\`\`
  `;

  const extractedCode = extractCode(llmResponse, 'typescript');
  if (extractedCode) {
    console.log('Extracted TypeScript code from LLM response:');
    console.log(extractedCode);
  }

  // Example: Using custom wrapper
  console.log('\n=== Example 8: Using Custom Wrapper ===\n');
  const customMarkdown = `
Here's some code with custom tags:

<code>typescript
function hello() {
  console.log('Hello!');
}
</code>

And another one:

<code>bash
echo "Hello World"
</code>
  `;

  const customBlocks = extractCodeBlocks(customMarkdown, {
    customWrapper: { start: '<code>', end: '</code>' },
  }) as CodeBlock[];
  console.log(`Found ${customBlocks.length} code blocks with custom wrapper:\n`);
  customBlocks.forEach((block, index) => {
    console.log(`Block ${index + 1}:`);
    console.log(`  Language: ${block.language || '(none)'}`);
    console.log(`  Code:\n${block.code}\n`);
  });
}

main().catch(console.error);
