import * as stylex from "@stylexjs/stylex"
import { Chip } from "../atoms/Chip"
import { color, font, space } from "../theme/tokens.stylex"

type Example = { label: string; text: string }
type Props = { examples: Example[]; onPick: (text: string) => void }

export function ExampleChips({ examples, onPick }: Props) {
  return (
    <div {...stylex.props(styles.root)}>
      <span {...stylex.props(styles.label)}>Try an example:</span>
      {examples.map((example) => (
        <Chip key={example.label} onClick={() => onPick(example.text)}>
          {example.label}
        </Chip>
      ))}
    </div>
  )
}

const styles = stylex.create({
  root: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.s2 },
  label: { marginInlineEnd: space.s1, fontFamily: font.ui, fontSize: font.md, color: color.textMuted },
})
