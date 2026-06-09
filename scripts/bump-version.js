const fs = require('node:fs');
const path = require('node:path');

const VERSION_PATTERN = /^0\.0\.(\d+)$/;
const root = path.resolve(__dirname, '..');
const packageJsonPath = path.join(root, 'package.json');
const packageLockPath = path.join(root, 'package-lock.json');

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

function bumpVersion() {
  const packageJson = readJson(packageJsonPath);
  const match = VERSION_PATTERN.exec(packageJson.version);

  if (!match) {
    throw new Error(`Expected package.json version to match ${VERSION_PATTERN}, got ${packageJson.version}`);
  }

  const nextVersion = `0.0.${Number(match[1]) + 1}`;
  packageJson.version = nextVersion;
  writeJson(packageJsonPath, packageJson);

  if (fs.existsSync(packageLockPath)) {
    const packageLock = readJson(packageLockPath);
    packageLock.version = nextVersion;

    if (packageLock.packages?.['']) {
      packageLock.packages[''].version = nextVersion;
    }

    writeJson(packageLockPath, packageLock);
  }

  return nextVersion;
}

if (require.main === module) {
  console.log(bumpVersion());
}

module.exports = { bumpVersion };
