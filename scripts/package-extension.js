const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const { bumpVersion } = require('./bump-version.js');

const root = path.resolve(__dirname, '..');
const outputDirectory = path.resolve(root, '..', 'vsix');
const packageJsonPath = path.join(root, 'package.json');
const packageLockPath = path.join(root, 'package-lock.json');
const packageJsonBefore = fs.readFileSync(packageJsonPath, 'utf8');
const packageLockBefore = fs.existsSync(packageLockPath)
  ? fs.readFileSync(packageLockPath, 'utf8')
  : undefined;
const packageJson = JSON.parse(packageJsonBefore);
const version = bumpVersion();
const outputPath = path.join(outputDirectory, `${packageJson.name}-${version}.vsix`);
const vscePath = path.join(root, 'node_modules', '@vscode', 'vsce', 'vsce');

fs.mkdirSync(outputDirectory, { recursive: true });

const result = spawnSync(
  process.execPath,
  [vscePath, 'package', '--out', outputPath],
  {
    cwd: root,
    stdio: 'inherit',
    shell: false
  }
);

if (result.error) {
  fs.writeFileSync(packageJsonPath, packageJsonBefore);

  if (packageLockBefore !== undefined) {
    fs.writeFileSync(packageLockPath, packageLockBefore);
  }

  throw result.error;
}

if (result.status !== 0) {
  fs.writeFileSync(packageJsonPath, packageJsonBefore);

  if (packageLockBefore !== undefined) {
    fs.writeFileSync(packageLockPath, packageLockBefore);
  }

  process.exit(result.status ?? 1);
}

console.log(outputPath);
