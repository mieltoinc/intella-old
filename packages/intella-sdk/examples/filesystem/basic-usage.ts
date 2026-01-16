import { IntellaSDK } from '../../src/index.js';

/**
 * Basic example demonstrating filesystem usage with Intella SDK
 */
async function main() {
  const sdk = new IntellaSDK();

  // Initialize filesystem with AgentFS provider
  console.log('Initializing AgentFS filesystem...');
  await sdk.initializeFilesystem('agentfs', {
    agentId: 'example-agent',
  });

  // Filesystem operations
  console.log('\n=== Filesystem Operations ===');
  
  // Write a file
  await sdk.writeFile('/hello.txt', 'Hello from Intella SDK!');
  console.log('✓ Wrote /hello.txt');

  // Read the file
  const content = await sdk.readFile('/hello.txt');
  console.log(`✓ Read /hello.txt: ${content}`);

  // Create a directory
  await sdk.createDirectory('/output', true);
  console.log('✓ Created /output directory');

  // Write a file in the directory
  await sdk.writeFile('/output/report.txt', 'This is a report');
  console.log('✓ Wrote /output/report.txt');

  // List directory contents
  const entries = await sdk.readDirectory('/output');
  console.log(`✓ Directory /output contains ${entries.length} entries:`);
  for (const entry of entries) {
    console.log(`  - ${entry.name} (${entry.stats.isDirectory ? 'dir' : 'file'})`);
  }

  // Key-value operations
  console.log('\n=== Key-Value Operations ===');
  
  await sdk.setValue('user:preferences', { theme: 'dark', language: 'en' });
  console.log('✓ Set user preferences');

  const preferences = await sdk.getValue('user:preferences');
  console.log(`✓ Got user preferences:`, preferences);

  // Tool call tracking
  console.log('\n=== Tool Call Tracking ===');
  
  await sdk.recordToolCall({
    tool: 'web_search',
    startedAt: Date.now() / 1000 - 5,
    endedAt: Date.now() / 1000 - 4,
    input: { query: 'AI agents' },
    output: { results: ['result1', 'result2'] },
    status: 'success',
  });
  console.log('✓ Recorded tool call');

  const history = await sdk.getToolCallHistory({ limit: 10 });
  console.log(`✓ Retrieved ${history.length} tool calls from history`);

  // Using memory provider (ephemeral, in-memory)
  console.log('\n=== Memory Provider (Ephemeral) ===');
  
  await sdk.closeFilesystem();
  await sdk.initializeFilesystem('memory');
  
  await sdk.writeFile('/temp.txt', 'Temporary file');
  console.log('✓ Wrote temporary file to memory filesystem');

  const tempContent = await sdk.readFile('/temp.txt');
  console.log(`✓ Read temporary file: ${tempContent}`);

  // Cleanup
  await sdk.closeFilesystem();
  console.log('\n✓ Closed filesystem');
}

main().catch(console.error);

