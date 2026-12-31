import { packager } from '@electron/packager'
import { execFileSync } from 'node:child_process'
import { resolve, join } from 'node:path'
import { readFileSync } from 'node:fs'

const version = JSON.parse(readFileSync('package.json', 'utf8')).devDependencies
  .electron
function defaultArch() {
  if (process.platform === 'darwin' && process.arch === 'x64') {
    // Intel Node can run under Rosetta even when the host is Apple silicon.
    const arm = execFileSync('/usr/sbin/sysctl', ['-in', 'hw.optional.arm64'], {
      encoding: 'utf8',
    })
    if (arm.trim() === '1') return 'arm64'
  }
  return process.arch
}
const arch = process.argv[2] || defaultArch()
if (!['arm64', 'x64'].includes(arch)) throw Error('Use arm64 or x64')
const paths = await packager({
  dir: '.',
  name: 'Vee',
  out: 'release',
  platform: 'darwin',
  arch,
  appBundleId: 'dev.sana.vee',
  appCategoryType: 'public.app-category.productivity',
  icon: resolve('assets/Vee.icns'),
  electronVersion: version,
  electronZipDir: process.env.VEE_RUNTIME_DIR,
  asar: true,
  overwrite: true,
  prune: false,
  osxSign: false,
  ignore: (file) =>
    !!file && !/^\/(dist|electron|package\.json)(\/|$)/.test(file),
})
for (const dir of paths) {
  const bundle = join(dir, 'Vee.app')
  if (process.platform === 'darwin') {
    execFileSync(
      '/usr/bin/codesign',
      ['--force', '--deep', '--sign', '-', bundle],
      { stdio: 'inherit' },
    )
    execFileSync(
      '/usr/bin/codesign',
      ['--verify', '--deep', '--strict', bundle],
      { stdio: 'inherit' },
    )
  }
  console.log('Built ' + bundle)
}
