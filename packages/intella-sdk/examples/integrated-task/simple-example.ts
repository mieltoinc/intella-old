/**
 * Simple Integrated Example
 * 
 * A concise example showing Agent + FileSystem + Sandbox integration
 */

import { IntellaSDK } from '../../src/index.js';
import 'dotenv/config';

async function simpleTask() {
  const sdk = new IntellaSDK();

  // 1. Initialize all components
  await sdk.initializeFilesystem('memory');
  await sdk.initializeSandbox('e2b', { templateId: 'base' });
  sdk.selectAgent('intella-lite', { model: 'gpt-4o' });

  // 2. Generate code with Agent
  const { text } = await sdk.executeTask({
    prompt: 'Write a Python script that prints "Hello from integrated SDK!"',
  });

  console.log('Text:', text);

  // 3. Extract and save code
  const code = text.match(/```python\n([\s\S]*?)\n```/)?.[1] || text;
  await sdk.writeFile('/script.py', code);

  // 4. Copy to sandbox and execute
  const codeContent = await sdk.readFile('/script.py');
  console.log('Code content:', codeContent);
  const codeString = typeof codeContent === 'string' ? codeContent : codeContent.toString('utf-8');

  console.log('Code string:', codeString);
  
  const sandbox = sdk.getActiveSandbox()!;
  await sandbox.writeFile('/tmp/script.py', codeString);
  console.log('Script written to sandbox');

  console.log('Executing script in sandbox', sandbox);
  const result = await sdk.executeInSandbox('python3 /tmp/script.py')
  console.log('Result:', result);
  console.log('Output:', result.result.stdout);

  // 5. Cleanup
  await sdk.closeSandbox();
  await sdk.closeFilesystem();
}

simpleTask().catch(console.error);

