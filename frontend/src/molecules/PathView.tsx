import * as stylex from "@stylexjs/stylex"
import { SegmentedControl, SegmentedControlItem } from "@ui-sdk/react/segmented-control"
import { Fragment, useState } from "react"
import type { PathRow, PathStep } from "../api/types"
import { control } from "../atoms/control"
import { color, font, radius, space } from "../theme/tokens.stylex"

type Props = { disease: string; rows: PathRow[]; unmatched: string[] }
type View = "steps" | "graph"

export function PathView({ disease, rows, unmatched }: Props) {
  const [view, setView] = useState<View>("steps")
  return (
    <div {...stylex.props(styles.root)}>
      <SegmentedControl<View>
        aria-label="Path view"
        value={view}
        onValueChange={(next) => next && setView(next)}
        {...stylex.props(styles.switch)}
      >
        <SegmentedControlItem value="steps" {...stylex.props(control.interactive, control.focus, styles.option)}>
          Steps
        </SegmentedControlItem>
        <SegmentedControlItem value="graph" {...stylex.props(control.interactive, control.focus, styles.option)}>
          Graph
        </SegmentedControlItem>
      </SegmentedControl>
      <Steps disease={disease} rows={rows} srOnly={view === "graph"} />
      {view === "graph" && <Graph disease={disease} rows={rows} />}
      {unmatched.map((finding) => (
        <p key={finding} {...stylex.props(styles.unmatched)}>
          {finding} reaches no edge of {disease}, so it adds nothing to this rank.
        </p>
      ))}
    </div>
  )
}

function Steps({ disease, rows, srOnly }: { disease: string; rows: PathRow[]; srOnly: boolean }) {
  return (
    <ul aria-label={`Path to ${disease}`} {...stylex.props(styles.steps, srOnly && control.srOnly)}>
      {rows.map((row) => (
        <li key={row.finding} {...stylex.props(styles.step)}>
          <span {...stylex.props(styles.chip, styles.finding)}>{row.finding}</span>
          {row.via.map((step) => (
            <Fragment key={step.name}>
              <span {...stylex.props(styles.edgeText)}>{step.edge === "down" ? "← is a ·" : "is a →"}</span>
              <span {...stylex.props(styles.chip, styles.term)}>{step.name}</span>
            </Fragment>
          ))}
          <span {...stylex.props(styles.edgeText)}>← has phenotype ·</span>
          <span {...stylex.props(styles.chip, styles.disease)}>{disease}</span>
        </li>
      ))}
    </ul>
  )
}

const NODE_W = 140
const GAP = 100
const NODE_H = 30
const ROW_H = 44
const NODE_PAD = 24
const DISEASE_FONT = "500 12px 'Inter Variable', system-ui, sans-serif"

let measureContext: CanvasRenderingContext2D | null | undefined
function textWidth(text: string) {
  measureContext ??= document.createElement("canvas").getContext("2d")
  if (!measureContext) {
    return text.length * 7.2
  }
  measureContext.font = DISEASE_FONT
  return measureContext.measureText(text).width
}

type Kind = "finding" | "term" | "disease"

const boxWidth = (names: string[]) => Math.max(NODE_W, ...names.map((name) => Math.ceil(textWidth(name)) + NODE_PAD))

function isALabel(via: PathStep[]) {
  const steps = via.length > 1 ? ` · ${via.length} steps` : ""
  if (via.some((step) => step.edge !== via[0]?.edge)) {
    return steps.trim()
  }
  return `${via[0]?.edge === "down" ? "← is a" : "is a →"}${steps}`
}

function Graph({ disease, rows }: { disease: string; rows: PathRow[] }) {
  const height = Math.max(rows.length, 1) * ROW_H
  const rowY = (i: number) => i * ROW_H + ROW_H / 2
  const diseaseY = height / 2
  const terms = rows.flatMap((row) => row.via.at(-1)?.name ?? [])
  const w = {
    finding: boxWidth(rows.map((row) => row.finding)),
    term: terms.length > 0 ? boxWidth(terms) : 0,
    disease: boxWidth([disease]),
  }
  const x = { finding: 0, term: w.finding + GAP, disease: w.finding + GAP + (w.term && w.term + GAP) }
  const width = x.disease + w.disease

  const edge = (key: string, from: Kind, y1: number, to: Kind, y2: number, label?: string) => {
    const x1 = x[from] + w[from]
    const x2 = x[to]
    const bend = from === "finding" && to === "disease" ? x.term + w.term : x1
    const mx = (bend + x2) / 2
    return (
      <g key={key}>
        <path
          d={`M ${x1} ${y1} L ${bend} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
          {...stylex.props(styles.edge, to === "term" ? styles.isA : styles.hasPhenotype)}
        />
        {label && (
          <text x={mx} y={(y1 + y2) / 2 - 4} textAnchor="middle" {...stylex.props(styles.edgeLabel)}>
            {label}
          </text>
        )}
      </g>
    )
  }

  const node = (key: string, kind: Kind, y: number, name: string) => (
    <g key={key}>
      <rect
        x={x[kind]}
        y={y - NODE_H / 2}
        width={w[kind]}
        height={NODE_H}
        rx={6}
        {...stylex.props(styles.node, kind === "disease" && styles.diseaseNode)}
      />
      <text
        x={x[kind] + w[kind] / 2}
        y={y}
        textAnchor="middle"
        dominantBaseline="central"
        {...stylex.props(styles.nodeText, kind === "disease" && styles.diseaseText)}
      >
        {name}
      </text>
    </g>
  )

  return (
    <svg aria-hidden="true" viewBox={`0 0 ${width} ${height}`} {...stylex.props(styles.svg, styles.svgWidth(width))}>
      {rows.flatMap((row, i) =>
        row.via.length > 0
          ? [
              edge(`${row.finding}-is-a`, "finding", rowY(i), "term", rowY(i), isALabel(row.via)),
              edge(`${row.finding}-has`, "term", rowY(i), "disease", diseaseY),
            ]
          : [edge(`${row.finding}-has`, "finding", rowY(i), "disease", diseaseY)],
      )}
      <text x={x.disease} y={diseaseY - NODE_H / 2 - 6} {...stylex.props(styles.edgeLabel)}>
        ← has phenotype
      </text>
      {rows.flatMap((row, i) => [
        node(`${row.finding}-finding`, "finding", rowY(i), row.finding),
        row.via.length > 0 ? node(`${row.finding}-term`, "term", rowY(i), row.via.at(-1)?.name ?? "") : null,
      ])}
      {node("disease", "disease", diseaseY, disease)}
    </svg>
  )
}

const styles = stylex.create({
  root: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: space.s3,
    padding: space.s3,
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: color.border,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    fontFamily: font.ui,
  },
  switch: {
    display: "inline-flex",
    gap: space.s1,
    padding: "3px",
    borderRadius: radius.md,
    backgroundColor: color.surfaceMuted,
  },
  option: {
    minHeight: "28px",
    paddingBlock: 0,
    paddingInline: space.s3,
    borderWidth: 0,
    borderRadius: radius.sm,
    fontFamily: font.ui,
    fontSize: font.md,
    fontWeight: { default: 500, ":is([data-checked])": 600 },
    color: { default: color.textSecondary, ":is([data-checked])": color.textPrimary },
    backgroundColor: { default: "transparent", ":is([data-checked])": color.surface },
    boxShadow: { default: "none", ":is([data-checked])": `0 1px 2px ${color.borderStrong}` },
  },
  steps: { display: "flex", flexDirection: "column", gap: "10px", margin: 0, padding: 0, listStyle: "none" },
  step: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.s2, fontSize: font.sm },
  chip: { paddingBlock: "5px", paddingInline: "10px", borderRadius: radius.sm },
  finding: { backgroundColor: color.accentSoft, color: color.accentSoftText, fontWeight: 500 },
  term: { backgroundColor: color.surfaceMuted, color: color.textSecondary },
  disease: { backgroundColor: color.textPrimary, color: color.onAccent, fontWeight: 500 },
  edgeText: { color: color.textMuted },
  unmatched: { margin: 0, fontSize: font.sm, color: color.textMuted },
  svg: { display: "block", width: "100%", height: "auto", overflow: "visible" },
  svgWidth: (width: number) => ({ maxWidth: `${width}px` }),
  edge: { fill: "none", strokeWidth: 1.5 },
  hasPhenotype: { stroke: color.accent },
  isA: { stroke: color.textMuted, strokeDasharray: "4 3" },
  edgeLabel: { fill: color.textMuted, fontFamily: font.ui, fontSize: font.xs, fontWeight: 600 },
  node: { fill: color.surface, stroke: color.borderStrong, strokeWidth: 1 },
  diseaseNode: { fill: color.textPrimary, stroke: color.textPrimary },
  nodeText: { fill: color.textPrimary, fontFamily: font.ui, fontSize: font.sm },
  diseaseText: { fill: color.onAccent, fontWeight: 500 },
})
