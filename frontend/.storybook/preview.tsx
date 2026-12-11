import "../src/theme/fonts"
import type { Preview } from "@storybook/react-vite"
import * as stylex from "@stylexjs/stylex"
import { color, font, space } from "../src/theme/tokens.stylex"

const styles = stylex.create({
  root: {
    boxSizing: "border-box",
    padding: space.s6,
    minHeight: "100vh",
    backgroundColor: color.bgApp,
    color: color.textPrimary,
    fontFamily: font.ui,
    fontSize: font.base,
    lineHeight: font.lineHeight,
  },
})

const preview: Preview = {
  tags: ["autodocs"],
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
  decorators: [
    (Story) => (
      <div {...stylex.props(styles.root)}>
        <Story />
      </div>
    ),
  ],
}

export default preview
