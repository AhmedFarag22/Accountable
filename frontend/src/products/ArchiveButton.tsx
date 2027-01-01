import { Archive, ArchiveRestore } from 'lucide-react'
import { use, useLayoutEffect, useRef, useState } from 'react'
import { errorMessage } from '../api/client'
import { useSetArchived } from '../api/products'
import type { Product } from '../api/types'
import { Button, IconButton } from '../components/Button'
import { TableSearchContext } from '../components/DataTable'
import { useNotice } from '../components/Notices'

/** Archives or restores at once, without asking, because it can be undone (R58). */
function useArchiving({ id, name, archived }: Product) {
  const setArchived = useSetArchived()
  const notice = useNotice()
  const [isSaving, setIsSaving] = useState(false)

  // Undo can be pressed after this button has gone, with its row or its page.
  const save = async (archive: boolean) => {
    setIsSaving(true)
    try {
      await setArchived.mutateAsync({ id, archived: archive })
      if (archive) notice({ text: `${name} archived`, action: { label: 'Undo', run: () => save(false) } })
      else notice({ text: `${name} restored` })
    } catch (error) {
      notice({ text: errorMessage(error), isError: true })
    } finally {
      setIsSaving(false)
    }
  }

  return {
    Icon: archived ? ArchiveRestore : Archive,
    verb: archived ? 'Restore' : 'Archive',
    button: {
      // Not `disabled`, which would lose the focus of someone using the keyboard.
      'aria-disabled': isSaving,
      onClick: () => void (isSaving || save(!archived)),
    },
  }
}

/** When the button leaves with its row while it has the focus, leaves the focus in the table's search box (R6). */
function useFocusAfterRow() {
  const button = useRef<HTMLButtonElement>(null)
  const search = use(TableSearchContext)
  useLayoutEffect(() => {
    const leaving = button.current
    const searchBox = search?.current
    return () => {
      if (!leaving || document.activeElement !== leaving) return
      // After a click with the mouse, the page stays where it is.
      searchBox?.focus({ preventScroll: !leaving.matches(':focus-visible') })
    }
  }, [search])
  return button
}

/** The button in a product's row. */
export function ArchiveIconButton({ product }: { product: Product }) {
  const { Icon, verb, button } = useArchiving(product)
  return (
    <IconButton ref={useFocusAfterRow()} label={`${verb} ${product.name}`} {...button}>
      <Icon size={16} aria-hidden="true" />
    </IconButton>
  )
}

/** The button on a product's page. */
export function ArchiveButton({ product }: { product: Product }) {
  const { Icon, verb, button } = useArchiving(product)
  return (
    <Button look="secondary" {...button}>
      <Icon size={16} aria-hidden="true" />
      {verb}
    </Button>
  )
}
