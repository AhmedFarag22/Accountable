import { test as base, expect, type Page } from '@playwright/test'
import { FIXED_NOW, Servers } from './servers'

type TestFixtures = {
  /** Console errors a test causes on purpose, such as a failed save. */
  expectedErrors: RegExp[]
  app: App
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
  app: async ({ page }, use) => use(new App(page)),
  baseURL: async ({ servers }, use) => use(servers.url),
  expectedErrors: async ({}, use) => use([]),
  page: async ({ page, servers, expectedErrors }, use) => {
    servers.command('seed')
    const errors: string[] = []
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
    page.on('pageerror', (error) => errors.push(String(error)))
    await page.clock.setFixedTime(new Date(FIXED_NOW))
    await use(page)
    const unexpected = errors.filter((text) => !expectedErrors.some((expected) => expected.test(text)))
    expect(unexpected, 'errors in the browser console').toEqual([])
  },
})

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

  search(kind: string, text: string) {
    return this.page.getByRole('searchbox', { name: `Search ${kind}` }).fill(text)
  }

  /** Types in a search-and-create field and picks one of its options. */
  async pick(field: string, text: string, option = text) {
    await this.page.getByRole('combobox', { name: field }).fill(text)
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
