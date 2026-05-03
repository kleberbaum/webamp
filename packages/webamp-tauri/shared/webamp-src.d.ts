// Type-checking boundary between webamp-tauri and the upstream Webamp
// source.
//
// We import Webamp's source directly (via the `webamp-src/*` Vite alias)
// so the bundler can apply Webamp's plugin pipeline. But asking tsc to
// follow those imports drags it into Webamp's own typing world — which
// has its own `tsconfig`, `allowJs`, and `@types/react` version. That
// pulls in incompatible csstype/@types/react dual-resolution noise that
// has nothing to do with our IPC layer.
//
// Treating the cross-package surface as opaque keeps responsibility for
// type-checking Webamp's source where it belongs (in Webamp's own
// `pnpm --filter webamp type-check`). Our type-check stays focused on
// the IPC bridge and window glue we actually own.
declare module "webamp-src/*" {
  const value: any;
  export default value;
  export = value;
}
