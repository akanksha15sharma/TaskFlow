import { createContext, createElement, useContext, type ReactNode } from 'react'
import { useStore } from 'zustand'
import { createTaskFlowStore, type TaskFlowState } from './createTaskFlowStore'

export const taskFlowStore = createTaskFlowStore()
const StoreContext = createContext(taskFlowStore)

// Context supplies a store instance; Zustand remains the state manager.
export function TaskFlowStoreProvider({ store, children }: { store: typeof taskFlowStore; children: ReactNode }) {
  return createElement(StoreContext.Provider, { value: store }, children)
}

export function useTaskFlowApi() {
  return useContext(StoreContext)
}

export function useTaskFlowStore<T>(selector: (state: TaskFlowState) => T): T {
  return useStore(useTaskFlowApi(), selector)
}
