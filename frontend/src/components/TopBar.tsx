import { SearchBox } from '../search/SearchBox'
import { UserMenu } from './UserMenu'

/**
 * Stays in view while the page scrolls under it. Its height is a token, so that nothing stops behind it.
 * At a screen scale of 125%, Chrome can draw it a fraction of a pixel low, and the page shows through. The shadow, in the page color, covers that.
 */
export function TopBar() {
  return (
    <header className="sticky top-0 z-10 flex h-bar items-end justify-between bg-page px-7 pb-3 shadow-[0_-1px_var(--color-page)]">
      {/* Room for all of the search box's words. */}
      <div className="w-[512px]">
        <SearchBox />
      </div>
      <UserMenu />
    </header>
  )
}
