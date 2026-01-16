/**
 * Production Build Script for Intella SDK E2B Template
 * 
 * Builds a production version of the template with tag 'intella-sdk'
 */

import 'dotenv/config';
import { Template, defaultBuildLogger } from 'e2b';
import { template } from './template.js';

async function main() {
  console.log('🔨 Building production template: intella-sdk\n');
  
  await Template.build(template, {
    alias: 'intella-sdk',
    cpuCount: 1,
    memoryMB: 1024,
    onBuildLogs: defaultBuildLogger(),
  });
  
  console.log('\n✅ Production template built successfully!');
  console.log('   Use template alias: "intella-sdk"');
}

main().catch((error) => {
  console.error('❌ Failed to build template:', error);
  process.exit(1);
});
