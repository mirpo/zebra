import type { Meta, StoryObj } from "@storybook/react-vite"
import * as stylex from "@stylexjs/stylex"
import { expect } from "storybook/test"
import { color, font, radius, space } from "./tokens.stylex"

const styles = stylex.create({
  grid: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: space.s3 },
  pair: { padding: space.s4, borderRadius: radius.lg, borderWidth: 1, borderStyle: "solid", borderColor: color.border },
  name: { fontSize: font.sm },
  bg: (bg: string, fg: string) => ({ backgroundColor: bg, color: fg }),
})

const pairs: [string, string, string][] = [
  ["textPrimary on surface", color.surface, color.textPrimary],
  ["textSecondary on surface", color.surface, color.textSecondary],
  ["textMuted on surface", color.surface, color.textMuted],
  ["textMuted on bgApp", color.bgApp, color.textMuted],
  ["textMuted on surfaceMuted", color.surfaceMuted, color.textMuted],
  ["textSecondary on surfaceMuted", color.surfaceMuted, color.textSecondary],
  ["onAccent on accent", color.accent, color.onAccent],
  ["accentSoftText on accentSoft", color.accentSoft, color.accentSoftText],
  ["textPrimary on accentHighlight", color.accentHighlight, color.textPrimary],
  ["ai on surface", color.surface, color.ai],
  ["ai on aiSoft", color.aiSoft, color.ai],
  ["warnText on warnSoft", color.warnSoft, color.warnText],
  ["accentSoftText on surface", color.surface, color.accentSoftText],
]

function Tokens() {
  return (
    <div {...stylex.props(styles.grid)}>
      {pairs.map(([name, bg, fg]) => (
        <div key={name} data-pair={name} {...stylex.props(styles.pair, styles.bg(bg, fg))}>
          <span {...stylex.props(styles.name)}>{name}</span>
        </div>
      ))}
    </div>
  )
}

const meta = { title: "Theme/Tokens", component: Tokens } satisfies Meta<typeof Tokens>
export default meta

function luminance(rgb: string) {
  const [r = 0, g = 0, b = 0] = (rgb.match(/[\d.]+/g) ?? []).map((c) => {
    const s = Number(c) / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export const ColorPairs: StoryObj<typeof meta> = {
  play: async ({ canvasElement }) => {
    for (const swatch of canvasElement.querySelectorAll<HTMLElement>("[data-pair]")) {
      const style = getComputedStyle(swatch)
      const [light, dark] = [luminance(style.color), luminance(style.backgroundColor)].sort((x, y) => y - x)
      const ratio = ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05)
      await expect(ratio, swatch.dataset.pair).toBeGreaterThanOrEqual(4.5)
    }
  },
}
