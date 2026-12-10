/**
 * Compile shopee-mcp into a standalone executable with `bun build --compile`.
 * The binary carries Bun, the server and the login, so the machine running it
 * needs neither Bun nor Node.js. The Apostate browser itself is still
 * downloaded on first launch, as with `bun src/index.ts`.
 *
 *   bun run build                      this machine's platform
 *   bun run build bun-linux-x64 ...    the named targets (cross-compiled)
 *   bun run build all                  every platform Apostate ships a browser for
 *
 * Output: dist/shopee-mcp-<target>[.exe]
 */
import type { BunPlugin } from 'bun';

// Platforms Apostate publishes a browser for: no Intel Mac, no 32-bit Windows.
const ALL_TARGETS = [
  'bun-windows-x64',
  'bun-linux-x64',
  'bun-linux-arm64',
  'bun-darwin-arm64',
] as const;

const APOSTATE_DIR = 'node_modules/@heretic-tech/apostate';

// Two spots in Apostate assume it runs from node_modules, so they are rewritten
// in the bundle only (`bun src/index.ts` uses the package untouched):
//
// 1. It reads JSON tables from its `assets/` folder, two levels above its
//    `dist/index.js`. In a compiled binary the code is <root>/<executable> and an
//    embedded directory is <root>/<its name>, so the embedded copy is
//    <root>/assets: point its package root at <root>.
// 2. It loads its driver with `import(name)`, which the bundler cannot follow,
//    so Patchright would be left out. Import Patchright by its literal name.
const APOSTATE_PATCHES: Array<[from: string, to: string]> = [
  [
    'const PACKAGE_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));',
    'const PACKAGE_ROOT = dirname(fileURLToPath(import.meta.url));',
  ],
  [
    'const loaded = await import(name);',
    'const loaded = name === "patchright" ? await import("patchright") : await import(name);',
  ],
];

const apostateForCompile: BunPlugin = {
  name: 'apostate-for-compile',
  setup(build) {
    build.onLoad(
      { filter: /[\\/]@heretic-tech[\\/]apostate[\\/]dist[\\/]index\.js$/ },
      async (args) => {
        let source = await Bun.file(args.path).text();
        for (const [from, to] of APOSTATE_PATCHES) {
          // Fail the build, not the binary, if an Apostate update moved the code.
          if (!source.includes(from)) {
            throw new Error(
              `${args.path} no longer contains \`${from}\`; update scripts/build.ts.`,
            );
          }
          source = source.replace(from, to);
        }
        return { contents: source, loader: 'js' };
      },
    );
  },
};

function hostTarget(): string {
  const os = process.platform === 'win32' ? 'windows' : process.platform;
  return `bun-${os}-${process.arch}`;
}

const requested = Bun.argv.slice(2);
const targets =
  requested.length === 0 ? [hostTarget()] : requested[0] === 'all' ? [...ALL_TARGETS] : requested;

for (const target of targets) {
  const outfile = `dist/shopee-mcp-${target.replace(/^bun-/, '')}${target.includes('windows') ? '.exe' : ''}`;
  const result = await Bun.build({
    entrypoints: ['./src/cli.ts'],
    plugins: [apostateForCompile],
    minify: true,
    compile: {
      target: target as Bun.Build.CompileTarget,
      outfile,
      assets: [`${APOSTATE_DIR}/assets`],
      // A .env next to where the binary runs still configures it; a stray
      // bunfig.toml in that folder should not.
      autoloadDotenv: true,
      autoloadBunfig: false,
    },
  });
  if (!result.success) {
    for (const log of result.logs) console.error(log);
    process.exit(1);
  }
  console.log(`built ${outfile}`);
}
