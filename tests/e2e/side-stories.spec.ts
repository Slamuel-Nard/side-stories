import { expect, test } from '@playwright/test'

const artifactId = process.env.E2E_ARTIFACT_ID ?? 'M-0001'

test('homepage shows seven designs and searches serials in read-only mode', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#relics a')).toHaveCount(7)
  const search = page.getByRole('search', { name: 'Find a card’s story' })
  await search.getByLabel('Find your card by serial number').fill('f 15')
  await search.getByRole('button', { name: 'View Story' }).click()
  await expect(page).toHaveURL(/\/archive\/F-0015$/)
  await expect(page.getByText(/only the current keeper/i)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Write Your Chapter' })).toHaveCount(0)
  await expect(page.locator('a[href^="/log/"]')).toHaveCount(0)
})

test('serial search explains invalid and unknown IDs without navigating', async ({ page }) => {
  await page.goto('/')
  const search = page.getByRole('search', { name: 'Find a card’s story' })
  const input = search.getByLabel('Find your card by serial number')
  await input.fill('not a serial')
  await input.press('Enter')
  await expect(search.getByRole('status')).toContainText('Enter a card serial number')
  await input.fill('F-9999')
  await input.press('Enter')
  await expect(search.getByRole('status')).toContainText('couldn’t find that serial')
  await expect(input).toHaveValue('F-9999')
  await expect(page).toHaveURL(/\/$/)
})

test('homepage opens a public artifact history without keeper controls', async ({
  page,
}) => {
  await page.goto('/')
  await expect(
    page.getByRole('heading', { name: /artifacts travel/i }),
  ).toBeVisible()

  await page.locator('#relics a').first().click()
  await expect(page).toHaveURL(/\/archive\//)
  await expect(page.getByText('Artifact ID')).toBeVisible()
  await expect(page.getByText(/only the current keeper/i)).toBeVisible()
  await expect(page.locator('[aria-hidden="true"].aspect-square')).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Write Your Chapter' }),
  ).toHaveCount(0)
})

test('unknown artifacts render the branded not-found page', async ({ page }) => {
  await page.goto('/archive/DOES-NOT-EXIST')
  await expect(
    page.getByRole('heading', { name: /not in the archive/i }),
  ).toBeVisible()
})

test('keeper code page explains saved code access', async ({ page }) => {
  await page.goto('/keeper-code')
  await expect(
    page.getByRole('heading', { name: /find your relic again/i }),
  ).toBeVisible()
  await expect(page.getByLabel(/artifact id/i)).toBeVisible()
  await expect(page.getByLabel(/keeper code/i)).toBeVisible()
  await expect(page.getByText(/unlocks Echoes/i)).toBeVisible()
})

test('printed QR artifact pages retain keeper chapter access', async ({
  page,
}) => {
  await page.goto(`/artifact/${artifactId}`)
  await expect(page.locator('[aria-hidden="true"].aspect-square')).toHaveCount(0)
  await expect(
    page.getByRole('link', { name: 'Write Your Chapter' }),
  ).toBeVisible()
})

test('invalid chapters preserve the form and show field errors', async ({
  page,
}) => {
  await page.goto(`/log/${artifactId}`)
  await expect(page.getByLabel(/chapter photo/i)).toBeVisible()
  await page.getByLabel(/tell the story/i).fill('Too short')
  await page.getByRole('button', { name: /save my chapter/i }).click()

  await expect(page.getByRole('alert')).toContainText(/correct/i)
  await expect(page.getByText(/at least 20 characters/i)).toBeVisible()
  await expect(page.getByLabel(/tell the story/i)).toHaveValue('Too short')
})

test('alpha chapter forms allow an optional photo', async ({ page }) => {
  await page.goto(`/alpha/log/${artifactId}`)
  await expect(page.getByLabel(/chapter photo/i)).toBeVisible()
  await expect(page.getByLabel(/chapter photo/i)).toHaveAttribute(
    'accept',
    'image/*',
  )
})

test('alpha landing cards open their stories before chapter submission', async ({
  page,
}) => {
  await page.goto('/alpha')

  await expect(
    page.getByRole('region', { name: 'Alpha archive totals' }),
  ).toBeVisible()
  await page
    .getByRole('link', { name: new RegExp(`View Story`, 'i') })
    .first()
    .click()

  await expect(page).toHaveURL(/\/alpha\/archive\//)
  await expect(page.getByText('The Alpha Chronicle')).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Write Your Chapter' }),
  ).toBeVisible()
})

test('valid chapters publish immediately with a public Instagram link', async ({
  page,
}) => {
  test.skip(
    process.env.E2E_ALLOW_WRITES !== 'true',
    'Set E2E_ALLOW_WRITES=true to run the live write smoke test.',
  )

  const marker = Date.now()
  const handle = 'side.stories'
  const story = `Playwright journey ${marker}: this is a public smoke-test chapter.`

  await page.goto(`/log/${artifactId}`)
  await page.getByLabel(/chapter location/i).fill('Automated smoke test')
  await page.getByLabel(/traveler name/i).fill('Playwright Traveler')
  await page.getByLabel(/instagram username/i).fill(`@${handle}`)
  await page.getByLabel(/tell the story/i).fill(story)
  await page.getByRole('button', { name: /save my chapter/i }).click()

  await expect(page.getByRole('heading', { name: /screenshot this/i })).toBeVisible()
  await expect(page.getByText(`/artifact/${artifactId}`)).toBeVisible()
  await page.getByRole('link', { name: /go read this artifact/i }).click()
  await expect(page).toHaveURL(new RegExp(`/artifact/${artifactId}$`))
  await expect(page.getByText(story)).toBeVisible()
  await expect(page.getByRole('link', { name: `@${handle}` })).toHaveAttribute(
    'href',
    `https://www.instagram.com/${handle}/`,
  )
})
