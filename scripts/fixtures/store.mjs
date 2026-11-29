// Existing workflow regressions use explicitly seeded historical workspaces.
// Fresh-start and migration tests call the real factory directly instead.
export async function loadFixtureStore(server) {
  const { createTaskFlowStore } = await server.ssrLoadModule('/src/store/createTaskFlowStore.ts')
  const { createFixtureWorkspace } = await server.ssrLoadModule('/scripts/fixtures/workspace.ts')
  const { saveWorkspace } = await server.ssrLoadModule('/src/services/storage.ts')
  return (options = {}) => {
    const store = createTaskFlowStore(options)
    if (store.getState().data.settings.onboardingComplete) return store
    const storage = options.storage ?? null
    const status = store.getState().persistence.status
    if (status === 'saved' && storage?.getItem('taskflow.workspace') !== null) return store
    const data = createFixtureWorkspace(options.now?.(), options.initialTheme)
    store.setState({ data })
    if (status === 'saved') store.setState({ persistence: saveWorkspace(storage, data) })
    const initialState = store.getState()
    return { ...store, getInitialState: () => initialState }
  }
}
