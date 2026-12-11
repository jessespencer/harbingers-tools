import { useEffect, useRef, useState } from 'react'
import { toast } from '../components/Toasts'
import { phaseIndex, phasesOf, projectDone, songDone, songStage } from '../progress'
import type { Project } from '../types'

/**
 * The moments: a song becomes ready to mix, ready to master, or done; the whole record is done.
 * Each gets a toast, and the rows that moved glow for a moment (`glow`); the record finishing pops the banner (`celebrate`).
 */
export function useMoments(project: Project) {
  const done = projectDone(project)
  const [glow, setGlow] = useState<Set<string>>(new Set())
  const [celebrate, setCelebrate] = useState(false)
  const prevStages = useRef<{ stages: Map<string, number>; done: boolean } | null>(null)
  // the glow and pop timers, cleared if the board goes away first
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>())
  useEffect(() => {
    const live = timers.current
    return () => { live.forEach(clearTimeout); live.clear() }
  }, [])
  const later = (fn: () => void, ms: number) => {
    const t = setTimeout(() => { timers.current.delete(t); fn() }, ms)
    timers.current.add(t)
  }

  useEffect(() => {
    const N = phasesOf(project).length
    // songs with nothing to do sit at -1, so they never "finish"
    const stageOf = (sid: string) => {
      const s = project.songs.find((x) => x.id === sid)!
      if (songDone(project, s)) return N
      const st = songStage(project, s)
      return st < N ? st : -1
    }
    const stages = new Map(project.songs.map((s) => [s.id, stageOf(s.id)]))
    const prev = prevStages.current
    if (prev) {
      const lit = (ids: string[]) => { setGlow(new Set(ids)); later(() => setGlow(new Set()), 1700) }
      if (done && !prev.done) {
        toast(`“${project.title}” is done: every song is mastered`, { good: true })
        lit(project.songs.map((s) => s.id))
        setCelebrate(true); later(() => setCelebrate(false), 2400)
      } else {
        const moved = project.songs.filter((s) => prev.stages.has(s.id) && stages.get(s.id)! > prev.stages.get(s.id)!)
        const say = (at: number, what: string) => {
          const these = moved.filter((s) => stages.get(s.id) === at)
          if (these.length) toast(`${these.map((s) => s.title).join(', ')} ${these.length > 1 ? 'are' : 'is'} ${what}`, { good: true })
          return these
        }
        const shown = [...say(phaseIndex(project, 'mix'), 'ready to mix'), ...say(phaseIndex(project, 'master'), 'ready to master'), ...say(N, 'done')]
        if (shown.length) lit(shown.map((s) => s.id))
      }
    }
    prevStages.current = { stages, done }
  }, [project, done])

  return { done, glow, celebrate }
}
