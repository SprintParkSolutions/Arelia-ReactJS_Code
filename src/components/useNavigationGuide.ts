import { useEffect, useState } from 'react'
import { milestones } from './journeyMilestones'


export const steps = [
  ['journey', 'Project Journey', 'The highlighted stage shows where your project stands. Once your project reaches a stage with a linked page, click it to open that page. You can revisit completed stages too.'],
  ['projectDetails', 'Customer Requirements', 'Enter your project details and tell the team what you need. Once your project reaches Customer Requirements, you can also click that stage in Project Journey to open this page.'],
  ['supervisor', 'Supervisor Information', 'View your supervisor’s details here. Once your project reaches Meet Your Supervisor, click that stage in Project Journey to open this page.'],
  ['siteVisit', 'Site Visit Appointment & Report', 'Approve or reschedule your appointment and read the visit report here. Once your project reaches Site Visit, click that stage in Project Journey to open this page.'],
  ['approvals', 'Review & Approvals', 'Approve pending items or request changes here. In Project Journey, click 3D Design, Proforma Invoice, Budget Review or Payment Terms to open its review page once your project reaches that stage.'],
  ['tracking', 'Project Tracking', 'Expand Project Tracking to find four pages. Let’s look at each one.'],
  ['status', 'Project Status', 'Check your progress and completed stages here. Once your project reaches Project Execution, click that stage in Project Journey to open this page.'],
  ['vendor', 'Vendor Tasks', 'See the work assigned to vendors and check the status of each task.'],
  ['payment', 'Payment Terms', 'Review your payment schedule and installment details here. Once your project reaches First Installment, click that stage in Project Journey to open your schedule.'],
  ['documents', 'Documents & Reports', 'Find the documents and reports shared for your project.'],
  ['cases', 'Support Cases', 'Select New Case to raise a request with the team. Return here to track its status. You can replay this guide beside the notification bell on Profile & Overview.'],
] as const

export function guideDescription(index: number, currentStep?: number) {
  const [id, , description] = steps[index]
  if (id !== 'journey' || currentStep === undefined) return description
  switch (milestones[currentStep]?.label) {
    case 'Client Agreement':
      return 'Your project is currently at the Client Agreement stage. The agreement will be sent to your registered email address. This stage is for progress tracking only. No action is required on the portal.'
    case 'Project Initiated':
      return 'Your project has been officially initiated. Our team is preparing for the next phase of your project. This stage is for progress tracking only and does not require any action on the portal.'
    default:
      return description
  }
}

export function useNavigationGuide(clientId: string, ready: boolean, pending = false, projectId?: string, stage?: number) {
  const key = 'arelia.navigationGuide.' + clientId
  const [session, setSession] = useState(() => ({
    key, index: localStorage.getItem(key) ? -1 : 0,
  }))
  if (session.key !== key) setSession({ key, index: localStorage.getItem(key) ? -1 : 0 })
  // Only gate the initial launch. Background polling must never interrupt a tour.
  const [startedFor, setStartedFor] = useState('')
  const waiting = Boolean(ready && clientId && session.index === 0 && startedFor !== key)
  useEffect(() => {
    if (!waiting || pending) return
    const timer = window.setTimeout(() => setStartedFor(key), 350)
    return () => window.clearTimeout(timer)
  }, [waiting, pending, key, projectId, stage])
  useEffect(() => {
    if (!waiting) return
    const fallback = window.setTimeout(() => setStartedFor(key), 8000)
    return () => window.clearTimeout(fallback)
  }, [waiting, key])
  const index = ready && clientId && !waiting ? session.index : -1
  const target = steps[index]?.[0]
  function move(index: number) {
    if (index === 0) setStartedFor(key)
    if (index < 0 || index >= steps.length) {
      index = -1
      try { localStorage.setItem(key, 'done') } catch { /* Keep dismissal for this session. */ }
    }
    setSession({ key, index })
  }
  return {
    menu: index > 0,
    tracking: ['tracking', 'status', 'vendor', 'payment', 'documents'].includes(target),
    approvals: target === 'approvals',
    index, move,
    showLauncher: Boolean(ready && clientId && session.index < 0),
  }
}
