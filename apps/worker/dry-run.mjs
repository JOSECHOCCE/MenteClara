import { execFileSync } from 'node:child_process';

// A placeholder binding is restricted to this local, non-publishing check.
execFileSync(process.execPath, ['node_modules/cf/bin/cf', 'deploy', '--dry-run'], {
  stdio: 'inherit',
  env: { ...process.env, MC_HYPERDRIVE_ID: '0'.repeat(32) },
});
