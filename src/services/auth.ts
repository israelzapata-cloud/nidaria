import { useSyncExternalStore } from 'react'
import { store } from '../data/store.ts'

/** Dueña con sesión abierta, o null. Con Supabase es una cuenta real; sin él, un perfil con PIN de prueba. */
export const useOwner = () => useSyncExternalStore(store.subscribe, store.getOwner)
