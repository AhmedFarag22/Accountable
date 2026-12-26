import { useEffect, useRef, useState } from 'react'
import type { Dashboard } from '../api/types'
import { STAGE_COLORS } from '../components/labels'
import { useTip } from '../components/Tip'
import { formatTotal } from '../lib/money'

const HEIGHT = 178
const TOP = 26
const MIDDLE = TOP + (HEIGHT - TOP) / 2
const TEXT_SIZE = 21
/** The width of one JetBrains Mono character at this size, with River's tight spacing. */
const CHARACTER = TEXT_SIZE * 0.55

/** The sales funnel as a river: its height at each stage is the value that reached it. */
export function River({ funnel }: { funnel: Dashboard['funnel'] }) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(1220)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])

  const { tipFor, tip } = useTip()
  const most = Math.max(funnel[0].value_cents, 1)
  const half = (cents: number) => Math.max((cents / most) * (HEIGHT - TOP) * 0.5, cents > 0 ? 1 : 0)
  const step = width / funnel.length
  return (
    <div ref={box}>
      <svg
        width={width}
        height={HEIGHT}
        className="block"
        role="img"
        aria-label={`Sales funnel, value that reached each stage: ${funnel.map((item) => `${item.stage} ${formatTotal(item.value_cents)}`).join(', ')}`}
      >
        {funnel.map(({ stage, value_cents }, i) => {
          const next = funnel[i + 1]
          const [here, there] = [half(value_cents), half((next ?? funnel[i]).value_cents)]
          const left = i * step
          const right = left + step - (next ? 3 : 0)
          const bend = left + step / 2
          const curve = (bend + right) / 2
          const text = formatTotal(value_cents)
          const textEnd = left + 16 + text.length * CHARACTER
          // Past the bend the band can be thinner, so long amounts need room there too.
          const fits = (textEnd > bend ? Math.min(here, there) : here) * 2 >= TEXT_SIZE + 9
          return (
            <g key={stage} {...tipFor(`${text} reached ${stage} in the last 12 months`)}>
              <path
                d={`M${left} ${MIDDLE - here}H${bend}C${curve} ${MIDDLE - here} ${curve} ${MIDDLE - there} ${right} ${MIDDLE - there}V${MIDDLE + there}C${curve} ${MIDDLE + there} ${curve} ${MIDDLE + here} ${bend} ${MIDDLE + here}H${left}z`}
                fill={STAGE_COLORS[stage].fill}
              />
              <text x={left + 2} y={13} className="fill-midnight text-sm font-semibold">
                {stage}
              </text>
              <text
                x={left + (fits ? 16 : 2)}
                y={fits ? MIDDLE + 7 : MIDDLE - here - 8}
                fill={fits ? STAGE_COLORS[stage].ink : 'var(--color-midnight)'}
                className="font-mono font-bold"
                style={{ fontSize: TEXT_SIZE, letterSpacing: '-0.05em' }}
              >
                {text}
              </text>
            </g>
          )
        })}
      </svg>
      {tip}
    </div>
  )
}
