/**
 * 模型目录发现。
 *
 * 目录来自妙手 App 的模型选择器。这里做一个带 TTL 的进程内缓存，让：
 *  - 设置卡每次打开都能看到最新目录，不必重启；
 *  - 网关不可达时静默退回静态表（{@link MIAOSHOU_MODELS}），不影响对话；
 *  - 适配器的 `modelsProvider` 每次读都是同步的（pi-ai 的 `getModels` 是同步的）。
 *
 * @module dsh-connect-miaoshou/discovery
 */
import { CATALOG_TTL_MS, fetchMiaoshouCatalog } from './miaoshou-gateway.ts'
import { MIAOSHOU_MODELS, type MiaoshouModelInfo } from './miaoshou-catalog.ts'

/** 发现结果的有效期；与网关侧目录缓存一致（10 分钟）。 */
export const DISCOVERY_TTL_MS = CATALOG_TTL_MS

interface DiscoveryState {
  models: readonly MiaoshouModelInfo[]
  source: 'gateway' | 'builtin'
  at: number
}

/** 设置卡、适配器、模型发现共享一份目录，异步更新完成后一起失效。 */
export function createDiscovery(fetchCatalog = fetchMiaoshouCatalog) {
  let state: DiscoveryState = { models: MIAOSHOU_MODELS, source: 'builtin', at: 0 }
  let pending: Promise<readonly MiaoshouModelInfo[]> | undefined
  const listeners = new Set<() => void>()

  function read(force = false): Promise<readonly MiaoshouModelInfo[]> {
    if (pending) return pending
    if (!force && Date.now() - state.at < DISCOVERY_TTL_MS) return Promise.resolve(state.models)
    const request = fetchCatalog({ force }).then(result => {
      // invalidate 后旧请求即使晚到，也不能覆盖新目录或清空新请求。
      if (pending !== request) return state.models
      if (result.models.length > 0) {
        const changed = state.source !== result.source || JSON.stringify(state.models) !== JSON.stringify(result.models)
        state = { models: result.models, source: result.source, at: Date.now() }
        if (changed) for (const notify of listeners) notify()
      } else state.at = Date.now()
      return state.models
    }, () => {
      if (pending === request) state.at = Date.now()
      return state.models
    }).finally(() => { if (pending === request) pending = undefined })
    pending = request
    return request
  }

  return {
    read,
    liveModels(): readonly MiaoshouModelInfo[] {
      if (!pending && Date.now() - state.at >= DISCOVERY_TTL_MS) void read()
      return state.models
    },
    discoverySource: () => state.source,
    invalidateDiscovery() {
      pending = undefined
      state.at = 0
    },
    onCatalogChange(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
}

export const { liveModels, discoverySource, invalidateDiscovery, onCatalogChange, read: readCatalog } = createDiscovery()

export function refreshModels(): Promise<readonly MiaoshouModelInfo[]> {
  return readCatalog(true)
}
