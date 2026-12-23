import { useState } from 'react'
import {
  Apple,
  BookOpen,
  ClipboardList,
  Dumbbell,
  Gift,
  LayoutDashboard,
  ScrollText,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useWorldStore } from '../../store/worldStore'
import { getLogReviewStatus } from './shared/coachHelpers'
import { OverviewTab } from './tabs/OverviewTab'
import { ClientRosterTab } from './tabs/ClientRosterTab'
import { ReviewQueueTab } from './tabs/ReviewQueueTab'
import { ProgramBuilderTab } from './tabs/ProgramBuilderTab'
import { CodexManagerTab } from './tabs/CodexManagerTab'
import { NutritionPlansTab } from './tabs/NutritionPlansTab'
import { RewardsTab } from './tabs/RewardsTab'
import { LedgerExportTab } from './tabs/LedgerExportTab'
import type { CoachTabId } from './tabs/types'

const TABS: Array<{
  id: CoachTabId
  label: string
  description: string
  icon: LucideIcon
}> = [
  {
    id: 'overview',
    label: 'Overview & Alerts',
    description:
      'KPIs, the quick action queue, and the live training feed across every client.',
    icon: LayoutDashboard,
  },
  {
    id: 'roster',
    label: 'Client Roster',
    description:
      'Searchable roster with level, vitality, compliance, recent workouts, and a client detail drawer.',
    icon: Users,
  },
  {
    id: 'review',
    label: 'Submission Review Queue',
    description:
      'Review Oath Contracts and Wandering Grind logs, inspect evidence, approve idempotently, or request revision.',
    icon: ClipboardList,
  },
  {
    id: 'programs',
    label: 'Program Builder',
    description:
      'Create or edit weekly programs from the Codex of Techniques with rest per set and progressive warm-up ramps.',
    icon: Dumbbell,
  },
  {
    id: 'codex',
    label: 'Exercise Codex Manager',
    description:
      'Search, create, and edit Codex techniques, class affinity, attribute mapping, base Souls, and form-guide videos.',
    icon: BookOpen,
  },
  {
    id: 'nutrition',
    label: 'Nutrition Plans',
    description:
      'Assign and edit per-client daily targets, dietary restrictions, and review adherence history.',
    icon: Apple,
  },
  {
    id: 'rewards',
    label: 'Rewards & Redemptions',
    description:
      'Create or edit real-world rewards and process client redemptions from PENDING → PROCESSED → CLAIMED.',
    icon: Gift,
  },
  {
    id: 'ledger',
    label: 'Ledger & Data Export',
    description:
      'Read-only audit of immutable TX ledger entries with CSV exports and demo reset.',
    icon: ScrollText,
  },
]

export function CoachConsole() {
  const [activeTab, setActiveTab] = useState<CoachTabId>('overview')
  const [rosterDetailId, setRosterDetailId] = useState<string | null>(null)

  const workoutSubmissions = useWorldStore((state) => state.workoutSubmissions)
  const workoutLogs = useWorldStore((state) => state.workoutLogs)
  const pendingReviewCount =
    workoutSubmissions.filter((submission) => submission.status === 'pending').length +
    workoutLogs.filter(
      (log) => log.source === 'independent' && getLogReviewStatus(log) === 'pending',
    ).length

  const goToTab = (tab: CoachTabId) => {
    setActiveTab(tab)
    if (tab !== 'roster') setRosterDetailId(null)
  }

  const openClientDetail = (characterId: string) => {
    setRosterDetailId(characterId)
    setActiveTab('roster')
  }

  const activeTabMeta = TABS.find((tab) => tab.id === activeTab) ?? TABS[0]

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] text-teal-700 uppercase">
            Coach Console · Phase 3 · Full Operations
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            The Coach Console
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
            A clean, neutral workspace wired directly into the shared WorldState.
            Client changes appear here instantly — and your reviews post straight
            back to the client realm.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Shared WorldState · live sync
          </span>
          <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-500">
            8 tabs live · Foundation · Programs · Review · Codex · Nutrition · Rewards · Ledger
          </span>
        </div>
      </div>

      <nav
        aria-label="Coach Console sections"
        className="mt-4 flex gap-1 overflow-x-auto border-b border-slate-200"
        role="tablist"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon
          const active = tab.id === activeTab
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`coach-panel-${tab.id}`}
              id={`coach-tab-${tab.id}`}
              onClick={() => goToTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap transition ${
                active
                  ? 'border-teal-700 text-teal-800'
                  : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
              }`}
            >
              <Icon
                className={`h-4 w-4 ${active ? 'text-teal-700' : 'text-slate-400'}`}
                aria-hidden="true"
              />
              {tab.label}
              {tab.id === 'review' && pendingReviewCount > 0 ? (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    active ? 'bg-teal-100 text-teal-800' : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  {pendingReviewCount}
                </span>
              ) : null}
            </button>
          )
        })}
      </nav>

      <div className="mt-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-900">
            {activeTabMeta.label}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">{activeTabMeta.description}</p>
        </div>
      </div>

      <div
        className="mt-4"
        id={`coach-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`coach-tab-${activeTab}`}
      >
        {activeTab === 'overview' ? (
          <OverviewTab
            onOpenReviewQueue={() => goToTab('review')}
            onOpenRoster={() => goToTab('roster')}
            onOpenClient={openClientDetail}
            onOpenPrograms={() => goToTab('programs')}
          />
        ) : null}
        {activeTab === 'roster' ? (
          <ClientRosterTab
            detailCharacterId={rosterDetailId}
            onOpenDetail={(characterId) => setRosterDetailId(characterId)}
            onCloseDetail={() => setRosterDetailId(null)}
          />
        ) : null}
        {activeTab === 'review' ? <ReviewQueueTab /> : null}
        {activeTab === 'programs' ? <ProgramBuilderTab /> : null}
        {activeTab === 'codex' ? <CodexManagerTab /> : null}
        {activeTab === 'nutrition' ? <NutritionPlansTab /> : null}
        {activeTab === 'rewards' ? <RewardsTab /> : null}
        {activeTab === 'ledger' ? <LedgerExportTab /> : null}
      </div>
    </main>
  )
}
