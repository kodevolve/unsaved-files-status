import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';

import { runTests } from '@vscode/test-electron';

async function main(): Promise<void> {
  const extensionDevelopmentPath = path.resolve(__dirname, '../../..');
  const extensionTestsPath = path.resolve(__dirname, './suite');
  const testRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'kodevolve-unsaved-files-'));
  const workspacePath = path.join(testRoot, 'workspace');
  const userDataPath = path.join(testRoot, 'user-data');

  await fs.mkdir(workspacePath, { recursive: true });
  await fs.writeFile(path.join(workspacePath, 'named.txt'), 'saved\n', 'utf8');

  await runTests({
    extensionDevelopmentPath,
    extensionTestsPath,
    launchArgs: [
      workspacePath,
      '--disable-extensions',
      '--user-data-dir',
      userDataPath
    ]
  });
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
