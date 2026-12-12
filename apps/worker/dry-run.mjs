import { execFileSync } from 'node:child_process';

// Validate the configured binding without publishing a Worker.
execFileSync(process.execPath, ['node_modules/cf/bin/cf', 'deploy', '--dry-run'], {
  stdio: 'inherit',
});
