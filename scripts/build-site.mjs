import { execFileSync } from 'child_process';
import fs from 'fs';

fs.cpSync('public/island', 'site/public/island', { recursive: true });
execFileSync(process.execPath, ['node_modules/next/dist/bin/next', 'build', 'site', '--webpack'], { stdio: 'inherit' });
