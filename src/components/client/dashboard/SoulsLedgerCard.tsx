import { Flame, ScrollText } from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { PointTransaction, PointTransactionType } from '../../../types'
import type { SoulsSeriesPoint } from '../../../store/souls'
import { formatDateTime, formatSouls } from './format'

const TYPE_META: Record<PointTransactionType, { label: string; color: string }> = {
  workout_approval: { label: 'Workout Approval', color: '#ff8b3d' },
  independent_workout: { label: 'Wandering Grind', color: '#ffb46b' },
  quest: { label: 'Quest', color: '#edb552' },
  milestone: { label: 'Milestone', color: '#58c9ba' },
  consistency: { label: 'Consistency', color: '#edb552' },
  recovery: { label: 'Recovery', color: '#58c9ba' },
  nutrition: { label: 'Provisions', color: '#8ae6d7' },
  challenge: { label: 'Weekly Challenge', color: '#c4a6ff' },
  rest: { label: 'Rest', color: '#a29585' },
  cosmetic_purchase: { label: 'Shrine Cosmetic', color: '#e2604f' },
  reward: { label: 'Reward Redemption', color: '#c98e2c' },
  bonus: { label: 'Bonus', color: '#ffd27a' },
  penalty: { label: 'Penalty', color: '#e2604f' },
  adjustment: { label: 'Adjustment', color: '#c8bbaa' },
}

interface SoulsLedgerCardProps {
  transactions: PointTransaction[]
  series: SoulsSeriesPoint[]
  total: number
}

export function SoulsLedgerCard({
  transactions,
  series,
  total,
}: SoulsLedgerCardProps) {
  const rows = [...transactions].reverse()

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gold-400/25 bg-gold-400/[0.08] text-gold-300">
            <ScrollText className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div>
            <h3 className="font-display text-lg font-bold tracking-wide text-bone-50">
              Souls Ledger
            </h3>
            <p className="mt-0.5 flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.12em] text-gold-300/80 uppercase">
              <Flame className="h-3 w-3" aria-hidden="true" />
              {formatSouls(total)} Souls · centrally derived
            </p>
          </div>
        </div>
        <span className="rounded-full border border-white/[0.07] px-2 py-1 text-[9px] font-semibold tracking-[0.14em] text-bone-500 uppercase">
          Immutable
        </span>
      </div>

      {rows.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-white/10 bg-ash-950/35 px-4 py-6 text-center">
          <p className="text-xs font-semibold text-bone-300">The ledger is empty</p>
          <p className="mt-1 text-[11px] leading-relaxed text-bone-500">
            Approved workouts and milestones will write entries here.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-4 h-28 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={series}
                margin={{ top: 6, right: 4, left: -30, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="ashen-souls-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#edb552" stopOpacity={0.38} />
                    <stop offset="100%" stopColor="#edb552" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fill: '#7b7063', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  domain={[0, 'auto']}
                  tick={{ fill: '#7b7063', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#17130f',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: 10,
                    fontSize: 11,
                    color: '#f2ebdf',
                  }}
                  labelStyle={{ color: '#c8bbaa', marginBottom: 4 }}
                  cursor={{ stroke: 'rgba(255,255,255,0.12)' }}
                />
                <Area
                  type="monotone"
                  dataKey="balance"
                  name="Balance"
                  stroke="#edb552"
                  strokeWidth={2}
                  fill="url(#ashen-souls-fill)"
                  dot={{ r: 2, fill: '#ffd27a', strokeWidth: 0 }}
                  activeDot={{ r: 4, fill: '#ffe7b0', strokeWidth: 0 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <ul className="mt-3 max-h-[320px] divide-y divide-white/[0.05] overflow-y-auto pr-1 scrollbar-dark">
            {rows.map((transaction) => {
              const meta = TYPE_META[transaction.type]
              return (
                <li
                  key={transaction.id}
                  className="flex items-start justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs leading-snug font-medium text-bone-200">
                      {transaction.description}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[9px] tracking-wide text-bone-500 uppercase">
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: meta.color }}
                        aria-hidden="true"
                      />
                      {meta.label} · {formatDateTime(transaction.createdAt)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p
                      className={`font-mono text-xs font-semibold ${
                        transaction.amount >= 0 ? 'text-gold-300' : 'text-crimson-300'
                      }`}
                    >
                      {transaction.amount >= 0 ? '+' : ''}
                      {formatSouls(transaction.amount)}
                    </p>
                    <p className="mt-0.5 font-mono text-[9px] text-bone-600">
                      bal {formatSouls(transaction.balanceAfter)}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>

          <p className="mt-3 border-t border-white/[0.06] pt-3 text-[10px] leading-relaxed text-bone-600">
            Every entry carries a unique TX ID, source, and running balance.
            Approval is idempotent — history is never overwritten.
          </p>
        </>
      )}
    </section>
  )
}
