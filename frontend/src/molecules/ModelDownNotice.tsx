import { Notice } from "../atoms/Notice"

export function ModelDownNotice() {
  return (
    <Notice tone="warn">
      MedGemma 2 isn't running, so the note can't be analysed. Start it with <code>make start</code>.
    </Notice>
  )
}
