import { execFileSync } from 'child_process';
import fs from 'fs';

for (const folder of ['island', 'worlds']) fs.cpSync(`public/${folder}`, `site/public/${folder}`, { recursive: true });
execFileSync(process.execPath, ['node_modules/next/dist/bin/next', 'build', 'site', '--webpack'], { stdio: 'inherit' });
