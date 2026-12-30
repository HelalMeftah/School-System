import { execSync, spawnSync } from 'node:child_process'
import { existsSync, globSync, readFileSync } from 'node:fs'
import path from 'node:path'

// Windows NSIS build that also works on Linux without Wine:
// 1. electron-builder packages release/win-unpacked (rcedit step disabled).
// 2. Icon/version are injected into Madar.exe with resedit (pure JS).
// 3. The installer is compiled directly with makensis (build/installer.nsi),
//    avoiding electron-builder's Wine-based uninstaller-signing step.
// 4. Icon/version are injected into Madar-Setup.exe as well.
const version = JSON.parse(readFileSync('package.json', 'utf8')).version
const run = (cmd) => { console.log(`\n> ${cmd}`); execSync(cmd, { stdio: 'inherit' }) }

function findMakensis() {
  if (process.env.MAKENSIS && existsSync(process.env.MAKENSIS)) return process.env.MAKENSIS
  const probe = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['makensis'], { encoding: 'utf8' })
  if (probe.status === 0 && probe.stdout.trim()) return probe.stdout.trim().split(/\r?\n/)[0]
  const cacheRoots = [
    path.join(process.env.HOME ?? '', '.cache/electron-builder'),
    path.join(process.env.LOCALAPPDATA ?? '', 'electron-builder/Cache'),
  ]
  for (const root of cacheRoots) {
    if (!root || !existsSync(root)) continue
    const candidates = globSync('nsis-*/**/makensis*', { cwd: root })
      .filter((p) => (process.platform === 'win32' ? p.endsWith('makensis.exe') : p.endsWith('/makensis')))
    if (candidates[0]) return path.join(root, candidates[0])
  }
  return null
}

run('npm run build:desktop')
run('npx electron-builder --win dir --x64 -c.win.signAndEditExecutable=false')
run(`node scripts/inject-icon.mjs release/win-unpacked/Madar.exe ${version}`)

const makensis = findMakensis()
if (!makensis) {
  console.error('\nmakensis not found. Install NSIS (Windows: choco install nsis; Linux: apt install nsis) or set MAKENSIS=/path/to/makensis')
  process.exit(1)
}
const defines = [
  `-DAPP_VERSION=${version}`,
  `-DAPP_DIR=${path.resolve('release/win-unpacked')}`,
  `-DOUT_FILE=${path.resolve('release/Madar-Setup.exe')}`,
  `-DICON_FILE=${path.resolve('build/icon.ico')}`,
]
run(`"${makensis}" ${defines.join(' ')} build/installer.nsi`)
run(`node scripts/inject-icon.mjs release/Madar-Setup.exe ${version}`)
console.log('\nDone: release/Madar-Setup.exe')
