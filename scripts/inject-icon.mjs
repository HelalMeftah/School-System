import { readFileSync, writeFileSync } from 'node:fs'
import * as PELibrary from 'pe-library'
import * as ResEdit from 'resedit'

// Cross-platform replacement for rcedit/Wine on Linux:
// injects build/icon.ico + version strings into a Windows .exe in place.
// Usage: node scripts/inject-icon.mjs <exe> [version]
const exePath = process.argv[2]
const version = (process.argv[3] ?? '3.0.0').split('.').map((n) => Number(n) || 0)
if (!exePath) { console.error('usage: inject-icon.mjs <exe> [version]'); process.exit(1) }

const exe = PELibrary.NtExecutable.from(readFileSync(exePath))
const res = PELibrary.NtExecutableResource.from(exe)
const iconFile = ResEdit.Data.IconFile.from(readFileSync('build/icon.ico'))
const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries)
const groupId = groups[0]?.id ?? 1
ResEdit.Resource.IconGroupEntry.replaceIconsForResource(
  res.entries, groupId, 1033, iconFile.icons.map((item) => item.data),
)
const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0]
if (vi) {
  vi.setFileVersion(version[0] ?? 3, version[1] ?? 0, version[2] ?? 0, 0, 1033)
  vi.setProductVersion(version[0] ?? 3, version[1] ?? 0, version[2] ?? 0, 0, 1033)
  vi.setStringValues({ lang: 1033, codepage: 1200 }, {
    FileDescription: 'Madar — School Management System',
    ProductName: 'Madar',
    CompanyName: 'Helal Meftah',
    LegalCopyright: 'Copyright © 2026 Helal Meftah',
  })
  vi.outputToResourceEntries(res.entries)
}
res.outputResource(exe)
writeFileSync(exePath, Buffer.from(exe.generate()))
console.log(`icon + version injected into ${exePath} (group ${groupId})`)
