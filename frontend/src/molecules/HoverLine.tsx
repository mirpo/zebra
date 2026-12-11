import * as stylex from "@stylexjs/stylex"
import { useLayoutEffect, useState } from "react"
import { color } from "../theme/tokens.stylex"

type Props = { container: HTMLElement | null; from: HTMLElement | null; to: HTMLElement | null }

export function HoverLine({ container, from, to }: Props) {
  const [ends, setEnds] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null)

  useLayoutEffect(() => {
    if (!container || !from || !to) {
      setEnds(null)
      return
    }
    const update = () => {
      const box = container.getBoundingClientRect()
      const a = from.getBoundingClientRect()
      const b = to.getBoundingClientRect()
      const column = (from.parentElement ?? from).getBoundingClientRect()
      const next = {
        x1: column.right - box.left,
        y1: a.top + a.height / 2 - box.top,
        x2: b.left - box.left,
        y2: b.top + b.height / 2 - box.top,
      }
      setEnds((prev) =>
        prev && prev.x1 === next.x1 && prev.y1 === next.y1 && prev.x2 === next.x2 && prev.y2 === next.y2 ? prev : next,
      )
    }
    let frame = 0
    const schedule = () => {
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0
          update()
        })
      }
    }
    update()
    const observer = new ResizeObserver(schedule)
    for (const element of [container, from, to]) {
      observer.observe(element)
    }
    window.addEventListener("resize", schedule, { passive: true })
    window.addEventListener("scroll", schedule, { capture: true, passive: true })
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener("resize", schedule)
      window.removeEventListener("scroll", schedule, { capture: true })
    }
  }, [container, from, to])

  if (!ends) {
    return null
  }
  const { x1, y1, x2, y2 } = ends
  const bend = Math.max(40, Math.abs(x2 - x1) / 2)
  return (
    <svg aria-hidden="true" {...stylex.props(styles.svg)}>
      <path d={`M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`} {...stylex.props(styles.line)} />
      <circle cx={x2} cy={y2} r={3} {...stylex.props(styles.dot)} />
    </svg>
  )
}

const styles = stylex.create({
  svg: {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    overflow: "visible",
    pointerEvents: "none",
  },
  line: { fill: "none", stroke: color.accent, strokeWidth: "2px" },
  dot: { fill: color.accent },
})
