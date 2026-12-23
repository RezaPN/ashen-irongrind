import { useState } from 'react'
import {
  Apple,
  BarChart3,
  Compass,
  Flame,
  HeartPulse,
  LayoutDashboard,
  Mountain,
  ScrollText,
  Settings,
  Store,
  Swords,
  Trophy,
  type LucideIcon,
} from 'lucide-react'
import { useWorldStore } from '../../store/worldStore'
import { CosmeticSprite } from './shared/CosmeticSprite'
import { SanctumTab } from './tabs/SanctumTab'
import { OathContractsTab } from './tabs/OathContractsTab'
import { BattleModeTab } from './tabs/BattleModeTab'
import { WanderingGrindTab } from './tabs/WanderingGrindTab'
import { ProvisionsTab } from './tabs/ProvisionsTab'
import { VesselFatigueTab } from './tabs/VesselFatigueTab'
import { ChroniclesTab } from './tabs/ChroniclesTab'
import { LegendsTab } from './tabs/LegendsTab'
import { ShrineMerchantTab } from './tabs/ShrineMerchantTab'
import { ColossusTab } from './tabs/ColossusTab'
import { ProfileSettingsTab } from './tabs/ProfileSettingsTab'
import type { ClientTabId } from './tabs/types'

const TABS: Array<{ id: ClientTabId; label: string; shortLabel: string; icon: LucideIcon }> = [
  { id: 'sanctum', label: 'The Sanctum', shortLabel: 'Sanctum', icon: LayoutDashboard },
  { id: 'contracts', label: 'Oath Contracts', shortLabel: 'Contracts', icon: ScrollText },
  { id: 'battle', label: 'Battle Mode', shortLabel: 'Battle', icon: Swords },
  { id: 'grind', label: 'Wandering Grind', shortLabel: 'Grind', icon: Compass },
  { id: 'provisions', label: 'Provisions', shortLabel: 'Provisions', icon: Apple },
  { id: 'fatigue', label: 'Vessel Fatigue', shortLabel: 'Fatigue', icon: HeartPulse },
  { id: 'chronicles', label: 'Chronicles of the Vessel', shortLabel: 'Chronicles', icon: BarChart3 },
  { id: 'legends', label: 'Legends & Relics', shortLabel: 'Legends', icon: Trophy },
  { id: 'shrine', label: 'Shrine Merchant', shortLabel: 'Shrine', icon: Store },
  { id: 'colossus', label: 'Colossus & Echoes', shortLabel: 'Colossus', icon: Mountain },
  { id: 'profile', label: 'Profile Settings', shortLabel: 'Profile', icon: Settings },
]

export function ClientDashboard() {
  const activeCharacterId = useWorldStore((state) => state.activeCharacterId)
  const characters = useWorldStore((state) => state.characters)
  const classes = useWorldStore((state) => state.classes)
  const cosmeticItems = useWorldStore((state) => state.cosmeticItems)
  const selectCharacter = useWorldStore((state) => state.selectCharacter)
  const goToGate = useWorldStore((state) => state.goToGate)

  const [activeTab, setActiveTab] = useState<ClientTabId>('sanctum')
  const [battleSessionId, setBattleSessionId] = useState<string | null>(null)

  const activeCharacter =
    characters.find((character) => character.id === activeCharacterId) ?? null

  if (!activeCharacter) {
    return (
      <main className="relative isolate flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden px-4">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-ember-haze" />
        <div className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-ash-900/80 p-6 text-center shadow-panel">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-ember-500/30 bg-ember-500/10 text-ember-300">
            <Flame className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="mt-4 font-display text-2xl font-bold text-bone-50">
            No Soul Is Bound
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-bone-400">
            Choose a demo soul or awaken a new character at the Bonfire Gate to
            enter the Ashen Realm.
          </p>
          <button
            type="button"
            onClick={goToGate}
            className="mt-5 rounded-lg bg-gradient-to-r from-ember-500 to-ember-600 px-4 py-2.5 text-sm font-bold text-ash-950 transition hover:from-ember-400 hover:to-ember-500"
          >
            Return to Bonfire Gate
          </button>
        </div>
      </main>
    )
  }

  const renderTab = () => {
    switch (activeTab) {
      case 'sanctum':
        return <SanctumTab onNavigate={setActiveTab} />
      case 'contracts':
        return (
          <OathContractsTab
            onNavigate={setActiveTab}
            onEnterBattle={(sessionId) => {
              setBattleSessionId(sessionId)
              setActiveTab('battle')
            }}
          />
        )
      case 'battle':
        return (
          <BattleModeTab
            sessionId={battleSessionId}
            onSelectSession={setBattleSessionId}
            onNavigate={setActiveTab}
          />
        )
      case 'grind':
        return <WanderingGrindTab onNavigate={setActiveTab} />
      case 'provisions':
        return <ProvisionsTab />
      case 'fatigue':
        return <VesselFatigueTab />
      case 'chronicles':
        return <ChroniclesTab />
      case 'legends':
        return <LegendsTab />
      case 'shrine':
        return <ShrineMerchantTab />
      case 'colossus':
        return <ColossusTab />
      case 'profile':
        return <ProfileSettingsTab />
    }
  }

  return (
    <main className="relative isolate min-h-[calc(100vh-4rem)] overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-ember-haze opacity-80" />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-ash-grain opacity-35" />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.26em] text-ember-300 uppercase">
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              The Ashen Realm · Client View
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-wide text-bone-50 sm:text-4xl">
              Ember Hearth
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-bone-400">
              Your oath, ledger, contracts, battles, and recovery — all read from the
              shared WorldState.
            </p>
          </div>

          <div className="min-w-0">
            <p className="mb-2 text-[10px] font-semibold tracking-[0.2em] text-bone-500 uppercase lg:text-right">
              Souls in the Codex
            </p>
            <div
              className="flex flex-wrap gap-2 lg:justify-end"
              role="group"
              aria-label="Switch character"
            >
              {characters.map((character) => {
                const isSelected = character.id === activeCharacter.id
                const entryClass = classes.find(
                  (item) => item.id === character.classId,
                )
                const entryAccent = entryClass?.accent ?? '#f26522'
                return (
                  <button
                    key={character.id}
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={`Switch to ${character.name}`}
                    onClick={() => selectCharacter(character.id)}
                    style={
                      isSelected
                        ? {
                            borderColor: `${entryAccent}88`,
                            backgroundColor: `${entryAccent}14`,
                          }
                        : undefined
                    }
                    className={`inline-flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                      isSelected
                        ? 'text-bone-50'
                        : 'border-white/[0.07] bg-ash-900/50 text-bone-400 hover:border-white/15 hover:bg-ash-850/70 hover:text-bone-100'
                    }`}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-ash-950/65">
                      <CosmeticSprite
                        character={character}
                        cosmeticItems={cosmeticItems}
                        size={24}
                        alt={`${character.name} sprite`}
                      />
                    </span>
                    <span className="leading-tight">
                      <span className="block text-xs font-semibold">
                        {character.name}
                      </span>
                      <span
                        className="block text-[9px] font-semibold tracking-wide uppercase"
                        style={{ color: isSelected ? entryAccent : undefined }}
                      >
                        {entryClass?.focusLabel ?? 'Ashen'}
                        {character.isDemo ? ' · Demo' : ''}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <nav
          aria-label="Client realm sections"
          className="sticky top-16 z-30 -mx-4 mt-6 border-y border-white/[0.07] bg-ash-950/90 px-4 backdrop-blur-xl sm:-mx-6 sm:px-6"
        >
          <div
            className="flex gap-1.5 overflow-x-auto py-2.5 scrollbar-dark"
            role="tablist"
            aria-label="Client realm tabs"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon
              const isActive = tab.id === activeTab
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`client-tab-${tab.id}`}
                  aria-selected={isActive}
                  aria-controls={`client-panel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold whitespace-nowrap transition ${
                    isActive
                      ? 'border-ember-400/60 bg-ember-500/[0.12] text-bone-50 shadow-[0_0_0_1px_rgba(255,139,61,0.18)]'
                      : 'border-transparent text-bone-400 hover:border-white/10 hover:bg-white/[0.04] hover:text-bone-100'
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 ${isActive ? 'text-ember-300' : 'text-bone-500'}`}
                    aria-hidden="true"
                  />
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.shortLabel}</span>
                </button>
              )
            })}
          </div>
        </nav>

        <div
          key={`${activeCharacter.id}:${activeTab}`}
          id={`client-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`client-tab-${activeTab}`}
          className="mt-5"
        >
          {renderTab()}
        </div>
      </div>
    </main>
  )
}
