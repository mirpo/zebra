import * as stylex from "@stylexjs/stylex"
import { ExternalLink } from "lucide-react"
import { type ReactNode, useState } from "react"
import type { Match, PathData } from "../api/types"
import { Button } from "../atoms/Button"
import { Chip } from "../atoms/Chip"
import { control } from "../atoms/control"
import { text } from "../atoms/text"
import { color, font, radius, space } from "../theme/tokens.stylex"
import { PathView } from "./PathView"

type Props = {
  disease: string
  matched: Match[]
  hallmarks: string[]
  against?: string[]
  omimId: string
  path?: PathData | null | undefined
  ranks?: { ai: number | null; graph: number }
}

type Item = { key: string; content: ReactNode }

function Group({ label, items, tone = "neutral" }: { label: string; items: Item[]; tone?: "neutral" | "accent" }) {
  if (items.length === 0) {
    return null
  }
  return (
    <div {...stylex.props(styles.group)}>
      <span {...stylex.props(text.label)}>{label}</span>
      <ul aria-label={label} {...stylex.props(styles.chips)}>
        {items.map((item) => (
          <li key={item.key}>
            <Chip tone={tone}>{item.content}</Chip>
          </li>
        ))}
      </ul>
    </div>
  )
}

const plain = (name: string): Item => ({ key: name, content: name })

export function EvidencePanel({ disease, matched, hallmarks, against = [], omimId, path, ranks }: Props) {
  const [open, setOpen] = useState(false)
  const number = omimId.replace(/^OMIM:/, "")
  return (
    <div {...stylex.props(styles.panel)}>
      {ranks && (
        <p {...stylex.props(text.meta, styles.ranks)}>
          {ranks.ai !== null && `MedGemma #${ranks.ai} · `}graph #{ranks.graph}
        </p>
      )}
      <Group
        label="Matches your findings"
        tone="accent"
        items={matched.map((match) => ({
          key: match.name,
          content: (
            <>
              {match.name}
              {match.via && <span {...stylex.props(styles.via)}>via {match.via}</span>}
            </>
          ),
        }))}
      />
      <Group label="Hallmarks you haven't mentioned" items={hallmarks.map(plain)} />
      <Group label="Usually seen here, but not in this patient" items={against.map(plain)} />
      <div {...stylex.props(styles.actions)}>
        {path !== undefined && (
          <Button onClick={() => setOpen((was) => !was)}>{open ? "Hide path" : "Show path"}</Button>
        )}
        <a
          href={`https://omim.org/entry/${number}`}
          target="_blank"
          rel="noopener"
          {...stylex.props(control.focus, styles.link)}
        >
          Open in OMIM
          <ExternalLink size={14} aria-hidden />
          <span {...stylex.props(control.srOnly)}>(opens in a new tab)</span>
        </a>
      </div>
      {open &&
        path !== undefined &&
        (path ? (
          <PathView disease={disease} rows={path.rows} unmatched={path.unmatched} />
        ) : (
          <p {...stylex.props(styles.noPath)}>No path from your findings reaches this disease.</p>
        ))}
    </div>
  )
}

const styles = stylex.create({
  panel: { display: "flex", flexDirection: "column", gap: space.s3, fontFamily: font.ui },
  ranks: { margin: 0 },
  group: { display: "flex", flexDirection: "column", gap: space.s1 },
  chips: { display: "flex", flexWrap: "wrap", gap: space.s1, margin: 0, padding: 0, listStyle: "none" },
  via: { marginInlineStart: space.s1, color: color.textMuted },
  noPath: { margin: 0, fontSize: font.sm, color: color.textMuted },
  actions: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.s3 },
  link: {
    display: "inline-flex",
    alignItems: "center",
    gap: space.s1,
    borderRadius: radius.sm,
    fontSize: font.md,
    color: color.accentSoftText,
    textDecoration: "underline",
    textUnderlineOffset: "2px",
  },
})
