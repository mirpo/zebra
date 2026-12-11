import * as stylex from "@stylexjs/stylex"
import { TextArea } from "../atoms/TextArea"
import { canAnalyse } from "../domain/quotes"
import { ExampleChips } from "../molecules/ExampleChips"
import { ModelDownNotice } from "../molecules/ModelDownNotice"
import { NoteFooter } from "../molecules/NoteFooter"
import { color, font, radius, space } from "../theme/tokens.stylex"

type Example = { label: string; text: string }

type Props = {
  value: string
  onValueChange: (value: string) => void
  onRead: () => void
  reading: boolean
  modelDown: boolean
  examples: Example[]
}

export function StartHero({ value, onValueChange, onRead, reading, modelDown, examples }: Props) {
  return (
    <div {...stylex.props(styles.root)}>
      <h1 {...stylex.props(styles.title)}>Which patient doesn't add up?</h1>
      <p {...stylex.props(styles.lead)}>
        Describe them in plain words. Zebra Path ranks rare diseases from the graph and shows why. Nothing leaves this
        laptop.
      </p>
      {modelDown && <ModelDownNotice />}
      <div {...stylex.props(styles.card)}>
        <TextArea
          label="Patient note"
          value={value}
          onValueChange={onValueChange}
          placeholder="Age, what you see, what you ruled out, any gene result…"
          variant="bare"
          onSubmit={() => canAnalyse(value, reading) && onRead()}
          readOnly={reading}
        />
        <NoteFooter value={value} onRead={onRead} reading={reading} />
      </div>
      <p {...stylex.props(styles.framing)}>
        <strong {...stylex.props(styles.framingLabel)}>Research prototype.</strong> The list is AI suggestions to
        discuss with a specialist, not a diagnosis. Use made-up or anonymised notes.
      </p>
      <ExampleChips examples={examples} onPick={onValueChange} />
    </div>
  )
}

const styles = stylex.create({
  root: {
    display: "flex",
    flexDirection: "column",
    gap: space.s4,
    width: "100%",
    maxWidth: "872px",
    marginInline: "auto",
    fontFamily: font.ui,
  },
  title: {
    margin: 0,
    fontFamily: font.display,
    fontSize: font.hero,
    fontWeight: 500,
    letterSpacing: "-0.02em",
    lineHeight: 1.15,
    textAlign: "center",
    textWrap: "balance",
    color: color.textPrimary,
  },
  lead: { margin: 0, fontSize: font.lg, textAlign: "center", color: color.textMuted },
  card: {
    display: "flex",
    flexDirection: "column",
    gap: space.s3,
    padding: space.s4,
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: color.borderStrong,
    borderRadius: radius.xl,
    backgroundColor: color.surface,
    boxShadow: `0 1px 2px ${color.border}`,
  },
  framing: { margin: 0, paddingInline: space.s1, fontSize: font.sm, color: color.textMuted },
  framingLabel: { fontWeight: 600, color: color.textPrimary },
})
