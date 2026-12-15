import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Config, loaderSettings, effectiveIds } from '../src/miaoshou-config.ts'
import { withStoredSettings, writeStoredSetting } from '../src/miaoshou-store.ts'
import { catalogFromMaasModels, enabledModelsOf, MIAOSHOU_MODELS } from '../src/miaoshou-catalog.ts'
import { createMiaoshouAdapter } from '../src/miaoshou-adapter.ts'
import { createDiscovery } from '../src/miaoshou-discovery.ts'
import { registerMiaoshouCatalogRoute, WRITE_HEADER } from '../src/miaoshou-status.ts'
import { reasoningOf } from '../src/miaoshou-shim.ts'
import { modelParamsOf } from '../src/miaoshou-upstream.ts'
import { resolveDraft, selectedModelIds, selectionToSave } from '../src/client/contract.ts'

const models = MIAOSHOU_MODELS.slice(0, 2)
const modelIds = models.map(model => model.id)
const activeShim = { baseUrlSync: () => 'http://127.0.0.1:1', token: () => 'fixture' }

test('Loader 支持真实 volatile 引用和普通值', () => {
  const raw = { enabledModelIds: ['auto'], toolEmulation: true, baseUrl: 'https://example.invalid' }
  assert.deepEqual(loaderSettings(Config(raw)), raw)
  assert.deepEqual(loaderSettings(raw), raw)
  assert.equal(effectiveIds(Config({})), undefined)
})

test('读取最新配置时保留卡片覆盖，清空地址后仍使用默认值', t => {
  const dir = mkdtempSync(join(tmpdir(), 'miaoshou-settings-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const path = join(dir, 'settings.json')
  let ids = ['auto']
  const config = { enabledModelIds: { get: () => ids }, baseUrl: 'https://example.invalid' }
  assert.deepEqual(withStoredSettings(config, path).enabledModelIds, ids)
  writeStoredSetting('baseUrl', '', path)
  ids = ['glm-5.3']
  assert.deepEqual(withStoredSettings(config, path), { enabledModelIds: ids, toolEmulation: false, baseUrl: '' })
  writeStoredSetting('enabledModelIds', [], path)
  assert.equal(effectiveIds(withStoredSettings(config, path)), undefined)
  assert.throws(() => writeStoredSetting('enabledModelIds', [false], path))
})

test('空配置和指定名单的卡片选项与适配器完全一致', () => {
  for (const ids of [undefined, [], ['auto'], ['removed', 'auto'], ['removed']]) {
    const ui = selectedModelIds({ enabledModelIds: ids }, models)
    assert.deepEqual([...ui], enabledModelsOf(ids, models).map(model => model.id))
  }
  assert.equal(selectionToSave(new Set(), models), undefined)
  assert.deepEqual(selectionToSave(new Set(['auto']), models), ['auto'])
  assert.deepEqual(selectionToSave(new Set(modelIds), models), [])
})

test('旧版固定全量名单可以改为跟随新增模型', () => {
  const fixed = { enabledModelIds: modelIds }
  assert.equal(resolveDraft('all', fixed, models).dirty, true)
  assert.equal(resolveDraft('all', { enabledModelIds: [] }, models).dirty, false)
  assert.equal(resolveDraft('all', fixed, MIAOSHOU_MODELS).selected.size, MIAOSHOU_MODELS.length)
  assert.equal(resolveDraft(undefined, fixed, MIAOSHOU_MODELS).selected.size, models.length)
})

test('新模型有稳定 ID，忽略空白、重复和无效条目', () => {
  const catalog = catalogFromMaasModels({ data: [null, {}, { description: ' ' },
    { description: 'GLM-New', parameterDefinitions: [null, { id: 'effort', values: [null, { value: 'high' }] }] },
    { description: 'GLM-New' }, { description: 'LongCat-New' }] })
  assert.deepEqual(catalog.map(row => row.id), ['glm-new', 'LongCat-New'])
  assert.deepEqual(catalog[0].efforts, ['high'])
})

test('思考参数只发送目录明确支持的字段', () => {
  const catalog = [{ ...models[0], id: 'new', efforts: ['low'], thinkingOptions: false }]
  const params = (model, reasoning_effort, list = MIAOSHOU_MODELS) =>
    modelParamsOf(reasoningOf({ model, reasoning_effort }, list)).modelParams?.declarativeParams
  assert.deepEqual(params('new', 'low', catalog), { effort: 'low' })
  assert.equal(params('new', 'max', catalog), undefined)
  assert.equal(params('missing', 'on'), undefined)
  assert.deepEqual(params('LongCat-2.5', 'none'), { thinking: 'false' })
  assert.deepEqual(params('LongCat-2.5', 'on'), { thinking: 'true' })
  assert.deepEqual(params('kimi-k3', 'high'), { thinking: 'true', effort: 'high' })
})

test('pi-ai 在端口就绪、用户改选和更换目录后能重新枚举', async () => {
  let ready = false
  const startup = Promise.withResolvers()
  const shim = { ...activeShim, baseUrlSync: () => ready ? activeShim.baseUrlSync() : undefined, baseUrl: () => startup.promise }
  const { adapter, invalidate, setEnabledModelIds, setCatalog } = createMiaoshouAdapter({ shim })
  const list = () => adapter.listModels('miaoshou')
  assert.deepEqual(await list(), [])
  ready = true
  startup.resolve(activeShim.baseUrlSync())
  await startup.promise
  invalidate()
  const all = await list()
  assert.equal(all.length, 12)
  assert.ok(all.every(model => model.inputModalities.join() === 'text'))
  const glm = await adapter.resolveModel('miaoshou', 'glm-5.3')
  assert.deepEqual(glm.reasoning.efforts.map(e => e.id), ['low', 'high', 'max'])
  setEnabledModelIds(['auto'])
  assert.deepEqual((await list()).map(model => model.id), ['auto'])
  setCatalog(models)
  setEnabledModelIds(undefined)
  assert.deepEqual((await list()).map(model => model.id), modelIds)
})

test('目录先返回内置值，同步共享进行中的刷新，更新后通知选择器', async () => {
  const calls = []
  const discovery = createDiscovery(async ({ force }) => {
    calls.push(force)
    return { models: force ? models.slice(0, 1) : models, source: 'gateway' }
  })
  let notifications = 0
  const off = discovery.onCatalogChange(() => notifications++)
  assert.equal(discovery.liveModels(), MIAOSHOU_MODELS)
  assert.deepEqual(await discovery.read(), models)
  await discovery.read()
  assert.deepEqual(calls, [false])
  const manual = discovery.read(true)
  assert.equal(manual, discovery.read(true))
  await manual
  assert.deepEqual(calls, [false, true])
  assert.equal(discovery.liveModels().length, 1)
  assert.equal(notifications, 2)
  await discovery.read(true)
  assert.equal(notifications, 2)
  off()
  discovery.invalidateDiscovery()
  await discovery.read()
  assert.equal(notifications, 2)
})

test('较早的请求晚到时不会覆盖新的目录', async () => {
  const old = Promise.withResolvers()
  const next = Promise.withResolvers()
  const queue = [old, next]
  const discovery = createDiscovery(() => queue.shift().promise)
  const before = discovery.read()
  discovery.invalidateDiscovery()
  const after = discovery.read()
  next.resolve({ models, source: 'gateway' })
  await after
  old.resolve({ models: MIAOSHOU_MODELS, source: 'builtin' })
  await before
  assert.equal(discovery.liveModels(), models)
  assert.equal(discovery.discoverySource(), 'gateway')
})

test('目录路由等待刷新完成，GET 读缓存，POST 强制刷新，仅公布文本能力', async () => {
  let handler
  const webServer = { register(route) { handler = route.handler; return () => {} } }
  registerMiaoshouCatalogRoute({ webServer }, {
    modelsProvider: async force => force ? models : models.slice(0, 1),
    sourceProvider: () => 'gateway',
  })
  for (const method of ['GET', 'POST']) {
    let payload
    await handler({ method, headers: { host: 'localhost', [WRITE_HEADER]: '1' } }, {
      writeHead(status) { assert.equal(status, 200) }, end(body) { payload = JSON.parse(body) },
    })
    assert.equal(payload.models.length, method === 'POST' ? 2 : 1)
    assert.equal(payload.source, 'gateway')
    assert.ok(payload.models.every(model => !model.supportsImage))
  }
})
