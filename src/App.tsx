import { BonfireGate } from './components/client/BonfireGate'
import { ClientDashboard } from './components/client/ClientDashboard'
import { OnboardingWizard } from './components/client/OnboardingWizard'
import { ToastHost } from './components/shared/ToastHost'
import { TopBar } from './components/shared/TopBar'
import { CoachConsole } from './components/trainer/CoachConsole'
import { useWorldStore } from './store/worldStore'

export default function App() {
  const role = useWorldStore((state) => state.role)
  const screen = useWorldStore((state) => state.screen)

  if (role === 'coach') {
    return (
      <div
        data-theme="light"
        className="coach-theme min-h-screen bg-[#f6f5f2] font-sans text-slate-900 selection:bg-teal-700/15"
        style={{ colorScheme: 'light' }}
      >
        <TopBar />
        <CoachConsole />
        <ToastHost theme="light" />
      </div>
    )
  }

  return (
    <div data-theme="dark" className="min-h-screen bg-ash-950 text-bone-100">
      <TopBar />
      {screen === 'gate' ? <BonfireGate /> : null}
      {screen === 'onboarding' ? <OnboardingWizard /> : null}
      {screen === 'client' ? <ClientDashboard /> : null}
      <ToastHost />
    </div>
  )
}
