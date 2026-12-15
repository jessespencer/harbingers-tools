import { useStore } from '../store'
import { withExamples, withoutExamples } from '../seed'
import { dismissToast, toast } from './Toasts'

// demo mode: the examples come and go without touching the user's own projects
export function setExamples(show: boolean) {
  const { projects, settings, replaceData } = useStore.getState()
  const next = show ? withExamples(projects) : withoutExamples(projects)
  replaceData({ projects: next, inProgressWeight: settings.inProgressWeight })
  if (show) dismissToast('examples')
  else toast('Example projects hidden', {
    key: 'examples',
    action: { label: 'Undo', run: () => replaceData({ projects, inProgressWeight: useStore.getState().settings.inProgressWeight }) },
  })
}
