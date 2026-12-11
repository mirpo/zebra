import * as stylex from "@stylexjs/stylex"
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import type { Candidate, PathData } from "../api/types"
import { Notice } from "../atoms/Notice"
import { ProgressBar } from "../atoms/ProgressBar"
import { type Order, Tabs } from "../atoms/Tabs"
import { differentialRows } from "../domain/ranking"
import { DiseaseRow } from "../molecules/DiseaseRow"
import { EvidencePanel } from "../molecules/EvidencePanel"
import { color, font, radius, space } from "../theme/tokens.stylex"

const NOTES = {
  ai: "MedGemma 2 reordered the graph's top 10 using the note and the graph's facts. It can only reorder, never add a disease. The score is still the graph's.",
  graph: "Ranked by how well each disease matches your findings in the graph.",
  pending: "Updating MedGemma's view. The graph match shows until it arrives.",
  kept: "MedGemma 2 kept the graph's order: it read the note and the graph's facts and moved no disease.",
}

type Props = {
  graph: Candidate[] | null
  ai: string[] | null
  pending: boolean
  aiUnavailable: string | null
  paths?: Record<string, PathData | null>
  defaultOrder?: Order
  defaultOpenId?: string | null
  ranking?: boolean
}

export function DifferentialPanel({
  graph,
  ai,
  pending,
  aiUnavailable,
  paths = {},
  ranking = false,
  defaultOrder = "ai",
  defaultOpenId = null,
}: Props) {
  const [chosen, setChosen] = useState<Order>(defaultOrder)
  const [openId, setOpenId] = useState<string | null>(defaultOpenId)
  const { order, rows, note, rankOf } = differentialRows({ graph, ai, pending, aiUnavailable, chosen })
  const kept = note === "ai" && rows.every((c, i) => c.id === graph?.[i]?.id)
  const titleId = useId()
  const maxScore = Math.max(0, ...rows.map((c) => c.score))

  const rowEls = useRef(new Map<string, HTMLLIElement>())
  const lastTops = useRef(new Map<string, number>())
  const orderKey = rows.map((c) => c.id).join()
  const lastKey = useRef(orderKey)
  const frames = useRef<number[]>([])
  const cancelFrames = useCallback(() => {
    for (const frame of frames.current) {
      cancelAnimationFrame(frame)
    }
    frames.current = []
  }, [])
  useEffect(() => cancelFrames, [cancelFrames])
  const observeList = useCallback((list: HTMLOListElement | null) => {
    if (!list) {
      return
    }
    const observer = new ResizeObserver(() => {
      lastTops.current = new Map([...rowEls.current].map(([id, el]) => [id, el.offsetTop]))
    })
    observer.observe(list)
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    const reordered = orderKey !== lastKey.current
    lastKey.current = orderKey
    if (reordered) {
      cancelFrames()
    }
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches
    const tops = new Map<string, number>()
    for (const [id, el] of rowEls.current) {
      tops.set(id, el.offsetTop)
      const dy = (lastTops.current.get(id) ?? el.offsetTop) - el.offsetTop
      el.style.zIndex = reordered && dy > 0 ? "1" : ""
      if (!reordered || reduceMotion || dy === 0) {
        continue
      }
      el.style.transition = "none"
      el.style.transform = `translateY(${dy}px)`
      frames.current.push(
        requestAnimationFrame(() =>
          frames.current.push(
            requestAnimationFrame(() => {
              el.style.transition = "transform 320ms cubic-bezier(.2,.7,.2,1)"
              el.style.transform = ""
            }),
          ),
        ),
      )
    }
    lastTops.current = tops
  })

  const empty =
    graph === null
      ? "The ranked diseases appear here after you analyse the note."
      : rows.length === 0
        ? "Turn on at least one finding to rank."
        : null

  return (
    <section aria-labelledby={titleId} {...stylex.props(styles.root)}>
      <div {...stylex.props(styles.card)}>
        <div {...stylex.props(styles.head)}>
          <h2 id={titleId} {...stylex.props(styles.title)}>
            Differential
          </h2>
          {graph && <Tabs value={order} onValueChange={setChosen} aiDisabled={aiUnavailable !== null} />}
        </div>
        {pending && order === "ai" && graph && (
          <div {...stylex.props(styles.inset)}>
            <ProgressBar label="MedGemma 2 is weighing the top 10 against the note" />
          </div>
        )}
        {aiUnavailable && (
          <div {...stylex.props(styles.inset)}>
            <Notice tone="warn">{aiUnavailable}</Notice>
          </div>
        )}
        {graph === null && ranking ? (
          <div {...stylex.props(styles.inset)}>
            <ProgressBar label="The graph is ranking the diseases" />
          </div>
        ) : empty ? (
          <p {...stylex.props(styles.empty)}>{empty}</p>
        ) : (
          <ol
            ref={observeList}
            aria-label={note === "ai" ? "MedGemma's view" : "Graph match"}
            {...stylex.props(styles.list, note === "pending" && styles.pending)}
          >
            {rows.map((candidate, i) => {
              const open = candidate.id === openId
              return (
                <li
                  key={candidate.id}
                  {...stylex.props(styles.row)}
                  ref={(el) => {
                    if (el) {
                      rowEls.current.set(candidate.id, el)
                    }
                    return () => {
                      rowEls.current.delete(candidate.id)
                    }
                  }}
                >
                  <DiseaseRow
                    rank={i + 1}
                    candidate={candidate}
                    maxScore={maxScore}
                    tone={note === "ai" ? "ai" : "accent"}
                    open={open}
                    onOpenChange={(next) => setOpenId(next ? candidate.id : null)}
                  >
                    <EvidencePanel
                      disease={candidate.name}
                      matched={candidate.matched}
                      hallmarks={candidate.hallmarks}
                      against={candidate.against ?? []}
                      omimId={candidate.id}
                      ranks={rankOf(candidate.id)}
                      path={paths[candidate.id]}
                    />
                  </DiseaseRow>
                </li>
              )
            })}
          </ol>
        )}
      </div>
      {graph && graph.length > 0 && !aiUnavailable && (
        <p {...stylex.props(styles.note)}>{NOTES[kept ? "kept" : note]}</p>
      )}
    </section>
  )
}

const styles = stylex.create({
  root: { display: "flex", flexDirection: "column", gap: space.s3, fontFamily: font.ui },
  card: {
    overflow: "hidden",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: color.border,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  head: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.s3,
    minHeight: "40px",
    paddingBlock: space.s3,
    paddingInline: space.s4,
    borderBottomWidth: "1px",
    borderBottomStyle: "solid",
    borderBottomColor: color.divider,
  },
  title: { flexGrow: 1, margin: 0, fontSize: font.lg, fontWeight: 600, color: color.textPrimary },
  inset: { paddingBlock: space.s3, paddingInline: space.s4 },
  empty: { margin: 0, paddingBlock: space.s8, paddingInline: space.s4, fontSize: font.md, color: color.textMuted },
  list: { position: "relative", margin: 0, marginBlockEnd: "-1px", padding: 0, listStyle: "none" },
  pending: { filter: "grayscale(0.8)", transition: "filter 200ms ease-out" },
  row: { position: "relative" },
  note: { margin: 0, paddingInline: space.s1, fontSize: font.sm, color: color.textMuted },
})
