/** True in the single-page build, for hosts that only serve files (GitHub Pages, a Claude artifact). */
export const STATIC = import.meta.env.VITE_ROUTER === 'memory'
/** Such a build can use a server at another address. Without one, only Claude itself can answer, inside an artifact. */
export const NO_SERVER = STATIC && !import.meta.env.VITE_API_URL

type Use = (name: string) => Promise<unknown>
/** Present only when the page runs inside Claude as an artifact. */
export const hostUse = (name: string): Promise<unknown> => {
  const host = (window as { claude?: { use?: Use } }).claude
  return host?.use ? host.use(name).catch(() => null) : Promise.resolve(null)
}
