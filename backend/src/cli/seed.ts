import { readCommandConfig } from '../config/config.js';
import { loadEnv } from '../config/load-env.js';

loadEnv();

if (readCommandConfig(process.env).NODE_ENV === 'production') {
  console.error('Test data cannot be loaded in production.');
  process.exit(1);
}

// Test accounts are added together with the login.
console.log('There is no test data yet.');
