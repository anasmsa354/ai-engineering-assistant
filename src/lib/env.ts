/** True in the hosted single-page build, which has no server of its own. */
export const STATIC = import.meta.env.VITE_ROUTER === 'memory'

type Use = (name: string) => Promise<unknown>
/** Present only when the page runs inside Claude as an artifact. */
export const hostUse = (name: string): Promise<unknown> => {
  const host = (window as { claude?: { use?: Use } }).claude
  return host?.use ? host.use(name).catch(() => null) : Promise.resolve(null)
}
