import { test as base, expect, type BrowserContext, type BrowserContextOptions, type Page } from '@playwright/test'
import { FIXED_NOW, Servers } from './servers'

/** The tests use nothing else, so nothing they do can reach Supabase (R52). */
const THIS_COMPUTER = '127.0.0.1'
const isBeyondThisComputer = (url: string) => /^http/.test(url) && new URL(url).hostname !== THIS_COMPUTER

export const ALEX = 'alex.rivera@example.com'
export const JORDAN = 'jordan.lee@example.com'

type TestFixtures = {
  /** Who the test is signed in as. Null starts it signed out. */
  teammate: string | null
  /** Opens another browser that has only this saved in it, as after a restart. */
  openWith: (saved: BrowserContextOptions['storageState']) => Promise<Page>
  /** Opens a second browser, signed in as someone else. */
  openAs: (email: string) => Promise<Page>
  /** Console errors a test causes on purpose, such as a failed save. */
  expectedErrors: RegExp[]
  app: App
}

/** Watches every tab of a browser, and returns the check that nothing went wrong in any of them. */
function watch(context: BrowserContext, expectedErrors: RegExp[]) {
  const errors: string[] = []
  const strayRequests: string[] = []
  context.on('request', (request) => {
    if (isBeyondThisComputer(request.url())) strayRequests.push(request.url())
  })
  context.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  context.on('weberror', (webError) => errors.push(String(webError.error())))
  return () => {
    expect(strayRequests, 'requests beyond this computer').toEqual([])
    const unexpected = errors.filter((text) => !expectedErrors.some((expected) => expected.test(text)))
    expect(unexpected, 'errors in the browser console').toEqual([])
  }
}

export const test = base.extend<TestFixtures, { servers: Servers }>({
  servers: [
    async ({}, use, workerInfo) => {
      const servers = new Servers(workerInfo.parallelIndex)
      await servers.start()
      await use(servers)
      await servers.stop()
    },
    { scope: 'worker', timeout: 90_000 },
  ],
  // Chrome can't find any other address, so a stray request fails the test without being sent.
  launchOptions: { args: [`--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE ${THIS_COMPUTER}`] },
  app: async ({ page }, use) => use(new App(page)),
  baseURL: async ({ servers }, use) => use(servers.url),
  expectedErrors: async ({}, use) => use([]),
  teammate: [ALEX, { option: true }],
  storageState: async ({ servers, teammate }, use) => use(teammate ? await servers.signedIn(teammate) : undefined),
  context: async ({ context, servers, expectedErrors }, use) => {
    servers.command('seed')
    const checkNothingWentWrong = watch(context, expectedErrors)
    await context.clock.setFixedTime(new Date(FIXED_NOW))
    await use(context)
    checkNothingWentWrong()
  },
  openWith: async ({ browser, expectedErrors }, use) => {
    const opened: { context: BrowserContext; checkNothingWentWrong: () => void }[] = []
    await use(async (saved) => {
      const context = await browser.newContext({ storageState: saved })
      opened.push({ context, checkNothingWentWrong: watch(context, expectedErrors) })
      await context.clock.setFixedTime(new Date(FIXED_NOW))
      return context.newPage()
    })
    for (const { context, checkNothingWentWrong } of opened) {
      await context.close()
      checkNothingWentWrong()
    }
  },
  openAs: async ({ openWith, servers }, use) => use(async (email) => openWith(await servers.signedIn(email))),
})

/** Holds back every request of one kind to an address, until the returned function is called. */
export async function hold(page: Page, method: 'GET' | 'POST' | 'PATCH', address: string) {
  let release = () => {}
  const released = new Promise<void>((resolve) => (release = resolve))
  await page.route(`**/api/${address}`, async (route) => {
    if (route.request().method() === method) await released
    await route.continue()
  })
  return release
}

/** The things most tests do with a table and a form. */
export class App {
  readonly page: Page
  constructor(page: Page) {
    this.page = page
  }

  row(name: string) {
    return this.page.getByRole('row').filter({ has: this.page.getByRole('link', { name, exact: true }) })
  }

  async names() {
    await expect(this.page.getByRole('row').nth(1)).toBeVisible()
    return this.page.locator('tbody tr td:first-child').allTextContents()
  }

  expectNames = (names: string[]) => expect.poll(() => this.names()).toEqual(names)
  expectFirst = (name: string) => expect.poll(async () => (await this.names())[0]).toBe(name)

  /** Uses the table's own search box, not the one in the top bar. */
  search(kind: string, text: string) {
    return this.page.getByRole('searchbox', { name: `Search ${kind}`, exact: true }).fill(text)
  }

  /** Types in a search-and-create field and picks one of its options. */
  async pick(field: string, text: string, option = text) {
    await this.page.getByRole('combobox', { name: field, exact: true }).fill(text)
    await this.page.getByRole('option', { name: option, exact: true }).click()
  }

  button(name: string) {
    return this.page.getByRole('button', { name, exact: true })
  }

  /** Presses the form's own button and waits for the panel to close. */
  async submit(name: string) {
    await this.page.getByRole('dialog').getByRole('button', { name, exact: true }).click()
    await expect(this.page.getByRole('dialog')).toHaveCount(0)
  }
}

export { expect }
