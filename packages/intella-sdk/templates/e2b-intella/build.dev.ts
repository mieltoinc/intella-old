/**
 * Development Build Script for Intella SDK E2B Template
 * 
 * Builds a development version of the template with tag 'intella-sdk-dev'
 */

import 'dotenv/config';
import { Template, defaultBuildLogger } from 'e2b';
import { template } from './template.js';

async function main() {
  console.log('🔨 Building development template: intella-sdk-dev\n');
  
  await Template.build(template, {
    alias: 'intella-sdk-dev',
    cpuCount: 1,
    memoryMB: 1024,
    onBuildLogs: defaultBuildLogger(),
  });
  
  console.log('\n✅ Development template built successfully!');
  console.log('   Use template alias: "intella-sdk-dev"');
}

main().catch((error) => {
  console.error('❌ Failed to build template:', error);
  process.exit(1);
});
