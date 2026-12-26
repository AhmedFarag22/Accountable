import type { ReactNode } from 'react'
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { Dashboard } from '../api/types'
import { STAGE_COLORS } from '../components/labels'
import { Tip } from '../components/Tip'
import { formatMonth, plural } from '../lib/dates'
import { formatAxis, formatTotal } from '../lib/money'
import type { Stage } from '../lib/stages'

type Months = Dashboard['months']

const HEIGHT = 230
const AXIS = { fontSize: 11, fontFamily: 'var(--font-mono)', fill: 'var(--color-slate)' }
const VALUE = { fontSize: 12, fontFamily: 'var(--font-mono)', fontWeight: 600, fill: 'var(--color-ink)' }
const monthAxis = (
  <XAxis
    dataKey="month"
    tickFormatter={(month) => formatMonth(month)}
    tick={AXIS}
    tickLine={false}
    axisLine={false}
    interval={0}
    height={28}
    tickMargin={8}
  />
)

/** 2026, or Feb 2026 to Jan 2027 */
export function monthRange(months: Months): string {
  const [first, last] = [months[0].month, months[months.length - 1].month]
  return first.slice(0, 4) === last.slice(0, 4)
    ? first.slice(0, 4)
    : `${formatMonth(first, true)} to ${formatMonth(last, true)}`
}

/** A chart with the same figures as a table, for screen readers. */
function Chart({
  name,
  head,
  rows,
  height = HEIGHT,
  children,
}: {
  name: string
  head: string[]
  rows: string[][]
  height?: number
  children: ReactNode
}) {
  return (
    <figure className="relative">
      <div style={{ height }}>{children}</div>
      <div className="sr-only">
        <table>
          <caption>{name}</caption>
          <thead>
            <tr>
              {head.map((text) => (
                <th key={text} scope="col">
                  {text}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([first, ...rest]) => (
              <tr key={first}>
                <th scope="row">{first}</th>
                {rest.map((text, i) => (
                  <td key={i}>{text}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  )
}

type MonthTip = { active?: boolean; payload?: readonly { payload?: Months[number] }[] }

/** Round steps for an axis, from $0 up to just past the highest month. */
export function axisTicks(highest: number): number[] {
  if (highest <= 0) return [0, 100_00]
  const rough = highest / 4
  const size = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((times) => times * size).find((value) => value >= rough)!
  return Array.from({ length: Math.ceil(highest / step) + 1 }, (_, i) => i * step)
}

export function RevenueChart({ months }: { months: Months }) {
  const ticks = axisTicks(Math.max(...months.map((month) => month.won_cents)))
  // River's 46px, or wider when an amount such as $12.5k needs it: each character takes 6.6px.
  const axisWidth = Math.max(46, ...ticks.map((tick) => formatAxis(tick).length * 6.6 + 9))
  const best = months.reduce((top, month, i) => (month.won_cents > months[top].won_cents ? i : top), 0)
  const last = months.length - 1
  // The best month and this one, unless their labels would touch.
  const labeled = (i: number) => months[best].won_cents > 0 && (i === best || (i === last && best < last - 1))
  return (
    <Chart
      name="Revenue won each month"
      head={['Month', 'Revenue won']}
      rows={months.map((month) => [formatMonth(month.month, true), formatTotal(month.won_cents)])}
    >
      <ResponsiveContainer>
        <ComposedChart data={months} margin={{ top: 30, right: 34, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--color-grid)" />
          {monthAxis}
          <YAxis
            ticks={ticks}
            domain={[0, ticks[ticks.length - 1]]}
            tickFormatter={formatAxis}
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            width={axisWidth}
          />
          <Tooltip
            cursor={false}
            content={({ active, payload }: MonthTip) => {
              const month = active && payload?.[0]?.payload
              return month ? (
                <Tip>
                  {formatMonth(month.month, true)}: {formatTotal(month.won_cents)}
                </Tip>
              ) : null
            }}
          />
          <Area
            dataKey="won_cents"
            type="linear"
            stroke="none"
            fill="var(--color-green-tint)"
            fillOpacity={1}
            isAnimationActive={false}
            activeDot={false}
          />
          <Line
            dataKey="won_cents"
            type="linear"
            stroke="var(--color-solid)"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            isAnimationActive={false}
            activeDot={{ r: 6, fill: 'var(--color-green)', stroke: 'var(--color-panel)', strokeWidth: 2 }}
            dot={({ cx, cy, index }) => (
              <circle
                key={index}
                cx={cx}
                cy={cy}
                r={index === last ? 6 : 4}
                fill="var(--color-green)"
                stroke="var(--color-panel)"
                strokeWidth={2}
              />
            )}
          >
            <LabelList
              dataKey="won_cents"
              content={({ x, y, index, value }) =>
                labeled(index!) ? (
                  <text x={Number(x)} y={Number(y) - 13} textAnchor="middle" {...VALUE}>
                    {formatTotal(Number(value))}
                  </text>
                ) : null
              }
            />
          </Line>
        </ComposedChart>
      </ResponsiveContainer>
    </Chart>
  )
}

export function DealsWonChart({ months }: { months: Months }) {
  return (
    <Chart
      name="Deals won each month"
      head={['Month', 'Deals won']}
      rows={months.map((month) => [formatMonth(month.month, true), String(month.won_count)])}
    >
      <ResponsiveContainer>
        <BarChart data={months} barCategoryGap={4} margin={{ top: 24, right: 0, bottom: 0, left: 0 }}>
          {monthAxis}
          <YAxis hide domain={[0, 'dataMax']} />
          <Tooltip
            cursor={false}
            content={({ active, payload }: MonthTip) => {
              const month = active && payload?.[0]?.payload
              return month ? (
                <Tip>
                  {formatMonth(month.month, true)}: {plural(month.won_count, 'deal')} won
                </Tip>
              ) : null
            }}
          />
          <Bar
            dataKey="won_count"
            fill="var(--color-green)"
            radius={[4, 4, 0, 0]}
            maxBarSize={28}
            isAnimationActive={false}
          >
            <LabelList dataKey="won_count" position="top" offset={7} {...VALUE} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </Chart>
  )
}

/** In full while four fit side by side, then $1.2m. The tooltip always has the full amount. */
const formatLabel = (cents: number) => (cents >= 100_000_000 ? formatAxis(cents) : formatTotal(cents))

type StageRow = Dashboard['stages'][number]

/** Each open stage's value, with the part that's expected filled in. */
export function StageChart({ stages }: { stages: StageRow[] }) {
  return (
    <>
      <Chart
        name="Open pipeline by stage"
        height={202}
        head={['Stage', 'Total value', 'Expected revenue']}
        rows={stages.map((stage) => [stage.stage, formatTotal(stage.value_cents), formatTotal(stage.expected_cents)])}
      >
        <ResponsiveContainer>
          <BarChart data={stages} margin={{ top: 41, right: 0, bottom: 0, left: 0 }}>
            <XAxis
              dataKey="stage"
              interval={0}
              tickLine={false}
              axisLine={false}
              height={43}
              padding={{ right: 8 }}
              tick={<StageTick stages={stages} />}
            />
            <YAxis hide domain={[0, (most: number) => Math.max(most, 1)]} />
            <Tooltip
              cursor={false}
              content={({ active, payload }: { active?: boolean; payload?: readonly { payload?: StageRow }[] }) => {
                const row = active && payload?.[0]?.payload
                return row ? (
                  <Tip>
                    {row.stage}: {formatTotal(row.value_cents)} total, {formatTotal(row.expected_cents)} expected
                  </Tip>
                ) : null
              }}
            />
            <Bar dataKey="value_cents" barSize={46} isAnimationActive={false} shape={StageBar}>
              <LabelList
                dataKey="value_cents"
                position="top"
                offset={9}
                formatter={(value) => formatLabel(Number(value))}
                {...VALUE}
                fontWeight={500}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </Chart>
      <p className="mt-2.5 flex justify-center gap-3.5 pl-2 text-[13px] text-slate" aria-hidden="true">
        <span className="flex items-center gap-1.5">
          <i className="size-3 rounded bg-slate" />
          Expected
        </span>
        <span className="flex items-center gap-1.5">
          <i className="size-3 rounded bg-track" />
          Total value
        </span>
      </p>
    </>
  )
}

function StageBar({
  x,
  y,
  width,
  height,
  payload,
}: {
  x?: number
  y?: number
  width?: number
  height?: number
  payload?: StageRow
}) {
  if (!payload || !height) return null
  const { fill, tint } = STAGE_COLORS[payload.stage]
  const expected = height * (payload.expected_cents / payload.value_cents)
  const round = (tall: number) => Math.min(8, tall / 2)
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} rx={round(height)} fill={tint} />
      <rect x={x} y={y! + height - expected} width={width} height={expected} rx={round(expected)} fill={fill} />
    </g>
  )
}

function StageTick({
  x,
  y,
  payload,
  stages,
}: {
  x?: number
  y?: number
  payload?: { value: Stage }
  stages: StageRow[]
}) {
  const row = stages.find(({ stage }) => stage === payload?.value)
  return (
    <g textAnchor="middle">
      <text x={x} y={Number(y) + 8} {...VALUE} fontWeight={700}>
        {formatLabel(row?.expected_cents ?? 0)}
      </text>
      <text x={x} y={Number(y) + 31} fontSize={13} fill="var(--color-slate)">
        {row?.stage}
      </text>
    </g>
  )
}
