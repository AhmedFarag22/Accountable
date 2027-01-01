import { useMutation } from '@tanstack/react-query'
import { request } from './client'
import { useRecords, useReloadAll, useSaveRecord } from './records'
import type { Product, ProductInput } from './types'

/** Every product, including the archived ones. */
export const useProducts = () => useRecords<Product>('products')

export const useSaveProduct = (id?: number) => useSaveRecord<Product, ProductInput>('products', id)

export const useSetArchived = () =>
  useMutation({
    mutationFn: ({ id, archived }: Pick<Product, 'id' | 'archived'>) =>
      // There's nothing to send, but the backend takes only JSON.
      request<Product>('POST', `/products/${id}/${archived ? 'archive' : 'restore'}`, {}),
    onSuccess: useReloadAll(),
  })
