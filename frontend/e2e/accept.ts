import { mkdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { chromium, type Locator, type Page } from "playwright"

const BASE = process.env.BASE ?? "http://127.0.0.1:8000"
const DOWN = process.env.DOWN ?? "http://127.0.0.1:8002"
const SHOTS = process.env.SHOTS ?? "/tmp/zebra-accept"
const MODEL = 180_000
const STORY = (JSON.parse(readFileSync(new URL("../../demo/patients.json", import.meta.url), "utf8")) as Patient[])[0]
type Patient = { label: string; story: string }
if (!STORY) {
  throw new Error("demo/patients.json has no story")
}

mkdirSync(SHOTS, { recursive: true })
const results: { id: string; pass: boolean; detail: string; shot: string }[] = []
const hosts = new Set<string>()
const apiCalls: string[] = []
type Findings = { present: string[]; absent: string[]; genes: string[] }
let lastRank: Findings = { present: [], absent: [], genes: [] }
let lastSave: { ai: string[] | null; answers: unknown[] } | null = null
let questionIds: string[] = []
let answerSaves = -1

async function check(id: string, page: Page, run: () => Promise<string>) {
  const shot = join(SHOTS, `${id}.png`)
  let pass = true
  let detail: string
  try {
    detail = await run()
  } catch (error) {
    pass = false
    detail = error instanceof Error ? (error.message.split("\n")[0] ?? "") : String(error)
  }
  await page.screenshot({ path: shot, fullPage: true }).catch(() => undefined)
  results.push({ id, pass, detail, shot })
  console.log(`${pass ? "PASS" : "FAIL"} ${id}: ${detail}`)
}

function expect(ok: boolean, message: string) {
  if (!ok) {
    throw new Error(message)
  }
}

async function until(test: () => Promise<boolean>, timeout: number, message: string) {
  const end = Date.now() + timeout
  while (!(await test())) {
    expect(Date.now() < end, message)
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
}

function record(page: Page) {
  page.on("request", (request) => {
    const url = new URL(request.url())
    hosts.add(url.hostname)
    if (url.pathname.startsWith("/api/")) {
      apiCalls.push(url.pathname.slice(5))
    }
    if (url.pathname === "/api/rank") {
      lastRank = request.postDataJSON()
    }
    if (url.pathname === "/api/cases" && request.method() === "POST") {
      lastSave = request.postDataJSON()
    }
  })
  page.on("response", async (response) => {
    if (new URL(response.url()).pathname === "/api/question" && response.ok()) {
      questionIds = ((await response.json()).questions as { id: string }[]).map((q) => q.id)
    }
  })
}

const list = (page: Page) => page.getByRole("main").getByRole("list", { name: /^(MedGemma's view|Graph match)$/ })
const names = async (page: Page) =>
  (await list(page).getByRole("listitem").getByRole("button").first().count()) === 0
    ? []
    : (await list(page).locator(":scope > li > div > button").allTextContents()).map((t) =>
        t.replace(/^\d+/, "").replace(/OMIM:.*$/, ""),
      )
const graphOrder = async (page: Page) => {
  await page.getByRole("tab", { name: "Graph match" }).click()
  return names(page)
}
const findings = (page: Page) =>
  page
    .getByRole("region", { name: "Has" })
    .getByRole("checkbox")
    .evaluateAll((boxes) => boxes.map((b) => `${b.getAttribute("aria-label")}:${b.getAttribute("aria-checked")}`))
const row = (page: Page, name: string) =>
  list(page)
    .getByRole("listitem")
    .filter({ has: page.getByText(name, { exact: true }) })
const settled = async (page: Page) => {
  await page.waitForLoadState("networkidle", { timeout: MODEL })
  await page.waitForTimeout(1500)
  await page.waitForLoadState("networkidle", { timeout: MODEL })
}

async function readStory(page: Page, base: string, extra = "") {
  await page.goto(base)
  await page.getByRole("button", { name: STORY?.label }).click()
  const box = page.getByRole("textbox")
  if (extra) {
    await box.fill(`${await box.inputValue()} ${extra}`)
  }
  await page.getByRole("button", { name: "Analyse", exact: true }).click()
  await page.waitForURL(/\/case\/[0-9a-f]{32}$/)
}

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } })
record(page)
let read = 0
let caseUrl = ""

await check("example-chip-and-read", page, async () => {
  await page.goto(BASE)
  await page.getByRole("button", { name: STORY.label }).click()
  expect((await page.getByRole("textbox").inputValue()) === STORY.story, "the chip did not fill story 1")
  await page.getByRole("button", { name: "Analyse", exact: true }).click()
  read = Date.now()
  await page.waitForURL(/\/case\/[0-9a-f]{32}$/)
  caseUrl = page.url()
  await page.getByRole("textbox", { name: "Patient note" }).or(page.getByText("Patient note")).first().waitFor()
  return `workbench at ${new URL(caseUrl).pathname}`
})

await check("read-story-1", page, async () => {
  const present = page.getByRole("region", { name: "Has" }).getByRole("checkbox")
  await until(
    async () => (await present.count()) >= 3 && (await list(page).getByRole("listitem").count()) === 10,
    Math.max(0, 30_000 - (Date.now() - read)),
    "no 3 present findings and 10 diseases within 30 s of Analyse",
  )
  return `${await present.count()} present, 10 diseases after ${((Date.now() - read) / 1000).toFixed(1)} s`
})

await check("medgemma-view", page, async () => {
  const ai = page.getByRole("list", { name: "MedGemma's view" })
  const unreadable = page.getByText("Couldn't read MedGemma's reply, so this is the graph match.")
  await ai.or(unreadable).first().waitFor({ timeout: MODEL })
  if (await unreadable.isVisible()) {
    return "valid false: the graph match with its notice"
  }
  expect((await ai.getByRole("listitem").count()) === 10, "MedGemma's view has no 10 rows")
  await ai.getByRole("listitem").first().getByRole("button").first().click()
  const ranks = await ai
    .getByText(/^MedGemma #\d+ · graph #\d+$/)
    .first()
    .textContent()
  return `10 rows, first row: ${ranks}`
})

await check("disease-evidence", page, async () => {
  await settled(page)
  const top = list(page).getByRole("listitem").first()
  if (!(await top.getByRole("list", { name: "Matches your findings" }).isVisible())) {
    await top.getByRole("button").first().click()
  }
  const matched = await top.getByRole("list", { name: "Matches your findings" }).getByRole("listitem").count()
  const hallmarks = await top
    .getByRole("list", { name: "Hallmarks you haven't mentioned" })
    .getByRole("listitem")
    .count()
  const genes = (await top.getByRole("button").first().textContent())?.replace(/^.*OMIM:\d+ · /, "") ?? ""
  expect(matched >= 1, "no matched finding")
  expect(hallmarks >= 1, "no hallmark")
  expect(genes !== "no gene listed", "no gene")
  return `${matched} matched, ${hallmarks} hallmarks, genes ${genes}`
})

await check("marfan-path", page, async () => {
  const marfan = row(page, "Marfan syndrome")
  if (!(await marfan.getByRole("list", { name: "Matches your findings" }).isVisible())) {
    await marfan.getByRole("button").first().click()
  }
  const matched = await marfan
    .getByRole("list", { name: "Matches your findings" })
    .getByRole("listitem")
    .allTextContents()
  await marfan.getByRole("button", { name: "Show path" }).click()
  const path = await marfan
    .getByRole("list", { name: "Path to Marfan syndrome" })
    .getByRole("listitem")
    .allTextContents()
  const missing = matched.map((m) => m.replace(/via .*$/, "")).filter((m) => !path.some((p) => p.startsWith(m)))
  expect(missing.length === 0, `no path for ${missing.join(", ")}`)
  const lens = path.find((p) => p.startsWith("Lens subluxation"))
  expect(lens?.includes("Ectopia lentis") === true, `Lens subluxation path: ${lens}`)
  return `${path.length} paths; ${lens}`
})

await check("hover-line", page, async () => {
  const box = page.getByRole("region", { name: "Has" }).getByRole("checkbox").first()
  const name = await box.getAttribute("aria-label")
  await box.hover()
  const lines = page.locator("main > svg path")
  await until(async () => (await lines.count()) === 1, 2000, "no line drawn")
  const words = await page.locator(`[data-term~="present:${await termId(box)}"]`).allTextContents()
  expect(words.length >= 1, "no words marked")
  return `${name} → "${words.join(" / ")}", one line`
})

async function termId(box: Locator) {
  return (
    (await box
      .locator("xpath=..")
      .getByText(/^HP:\d{7}$/)
      .textContent()) ?? ""
  )
}

await check("toggle-reranks", page, async () => {
  await settled(page)
  const before = await graphOrder(page)
  const boxes = page.getByRole("region", { name: "Has" }).getByRole("checkbox")
  for (let i = (await boxes.count()) - 1; i >= 0; i--) {
    const box = boxes.nth(i)
    const name = await box.getAttribute("aria-label")
    const start = Date.now()
    await box.click()
    const changed = await until(async () => (await names(page)).join() !== before.join(), 1000, "")
      .then(() => true)
      .catch(() => false)
    const ms = Date.now() - start
    await box.click()
    await settled(page)
    if (changed) {
      return `${name} off: graph order changed in ${ms} ms`
    }
  }
  throw new Error("no finding switched off changed the graph order within 1 s")
})

await check("questions", page, async () => {
  await settled(page)
  const card = page.getByRole("region", { name: "Suggested questions" })
  const asked: string[] = []
  for (let i = 0; i < 5; i++) {
    asked.push((await card.getByText(/ of your top 10 list it/).textContent())?.split(".")[0] ?? "")
    if (i < 4) {
      await card.getByRole("button", { name: "Next question" }).click()
    }
  }
  expect(new Set(asked).size === 5, `the arrows gave ${asked.join(", ")}`)
  const rankBody = lastRank
  const graphRank = async (body: Findings) => {
    const reply = await (
      await fetch(`${BASE}/api/rank`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
    ).json()
    return (reply.candidates as { name: string }[]).findIndex((c) => c.name === "Marfan syndrome") + 1
  }
  const base = await graphRank(rankBody)
  const ids = questionIds
  const moves: string[] = []
  for (const [i, id] of ids.entries()) {
    const yes = await graphRank({ ...rankBody, present: [...rankBody.present, id] })
    const no = await graphRank({ ...rankBody, absent: [...rankBody.absent, id] })
    moves.push(`${asked[i]} yes→${yes || "-"} no→${no || "-"}`)
  }
  console.log(`questions: Marfan graph rank ${base}; ${moves.join("; ")}`)
  for (let i = 0; i < 4; i++) {
    await card.getByRole("button", { name: "Previous question" }).click()
  }
  const before = await graphOrder(page)
  await card.getByRole("button", { name: "Yes" }).click()
  answerSaves = apiCalls.filter((c) => c === "cases").length
  await until(
    async () => (await names(page)).join() !== before.join(),
    5000,
    "answering Yes left the ranking as it was",
  )
  await settled(page)
  return `5 questions: ${asked.join(", ")}; Yes on ${asked[0]} changed the ranking; Marfan graph #${base}: ${moves.join("; ")}`
})

await check("reopen-saved-case", page, async () => {
  await settled(page)
  const unsaved = Date.now()
  await until(
    async () =>
      apiCalls.filter((c) => c === "cases").length > answerSaves &&
      Boolean(lastSave?.ai) &&
      Boolean(lastSave?.answers?.length),
    MODEL,
    "the answer was never saved with MedGemma's order",
  )
  console.log(`reopen: the answer was saved ${Date.now() - unsaved} ms after the page looked settled`)
  await settled(page)
  await page.getByRole("tab", { name: "MedGemma's view" }).click()
  const findingsBefore = await findings(page)
  const orderBefore = await graphOrder(page)
  await page.reload()
  await page.getByRole("region", { name: "Has" }).waitFor()
  await page.goto(BASE)
  const first = page.getByRole("region", { name: "Recent cases" }).getByRole("button").first()
  await first.waitFor()
  expect((await first.textContent())?.includes("Child, 12") === true, "the case is not first under Recent cases")
  const from = apiCalls.length
  await first.click()
  await page.waitForURL(caseUrl)
  await page.getByRole("region", { name: "Has" }).waitFor()
  await settled(page)
  expect((await findings(page)).join() === findingsBefore.join(), "the findings differ on reopen")
  expect(
    (await graphOrder(page)).join() === orderBefore.join(),
    `the ranking differs on reopen: ${orderBefore.join(", ")} → ${(await graphOrder(page)).join(", ")}`,
  )
  const model = apiCalls.slice(from).filter((c) => ["extract", "rank", "rerank"].includes(c))
  expect(model.length === 0, `reopen sent ${model.join(", ")}`)
  return "first under Recent cases; same findings and ranking; no extract, rank or rerank"
})

await check("not-understood", page, async () => {
  await readStory(page, BASE, "He hums when he reads.")
  const section = page.getByRole("region", { name: "Not understood" })
  await section.getByRole("listitem").first().waitFor({ timeout: MODEL })
  const lines = await section.getByRole("listitem").allTextContents()
  expect(
    lines.some((l) => /hums/i.test(l)),
    `not understood: ${lines.join(" | ")}`,
  )
  await settled(page)
  return `not understood: ${lines.join(" | ")}`
})

const down = await browser.newPage({ viewport: { width: 1440, height: 1100 } })
record(down)
await check("model-down", down, async () => {
  const health = await fetch(`${DOWN}/api/health`)
    .then((r) => r.json())
    .catch(() => null)
  expect(health?.model === "down", `no API with the model down on ${DOWN}`)
  await readStory(down, DOWN)
  await down
    .getByText(/isn't running, so the note can't be analysed/)
    .first()
    .waitFor({ timeout: 30_000 })
  await down.goto(DOWN)
  await down
    .getByRole("region", { name: "Recent cases" })
    .getByRole("button", { name: /[1-9]\d* findings?$/ })
    .first()
    .click()
  await down.getByRole("region", { name: "Has" }).waitFor()
  await settled(down)
  const before = await graphOrder(down)
  const boxes = down.getByRole("region", { name: "Has" }).getByRole("checkbox")
  let changed = false
  for (let n = (await boxes.count()) - 1; n >= 0 && !changed; n--) {
    await boxes.nth(n).click()
    changed = await until(async () => (await names(down)).join() !== before.join(), 3000, "")
      .then(() => true)
      .catch(() => false)
    await boxes.nth(n).click()
    await settled(down)
  }
  expect(changed, "toggling did not re-rank")
  return "Analyse shows the not running message; toggling re-ranks"
})

await check("local-only", page, async () => {
  const outside = [...hosts].filter((h) => h !== "127.0.0.1" && h !== "localhost")
  expect(outside.length === 0, `requests to ${outside.join(", ")}`)
  return `hosts: ${[...hosts].join(", ")}`
})

await browser.close()
console.log("\n| check | result | detail | screenshot |\n|---|---|---|---|")
for (const r of results) {
  console.log(`| ${r.id} | ${r.pass ? "pass" : "FAIL"} | ${r.detail.replaceAll("|", "/")} | ${r.shot} |`)
}
process.exit(results.every((r) => r.pass) ? 0 : 1)
