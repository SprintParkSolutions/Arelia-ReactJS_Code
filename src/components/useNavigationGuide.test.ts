import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { guideDescription, steps, useNavigationGuide } from './useNavigationGuide'

it('shows stage-specific tracking messages only on the journey step', () => {
  expect(guideDescription(0, 7)).toContain('sent to your registered email address')
  expect(guideDescription(0, 8)).toContain('Your project has been officially initiated.')
  expect(guideDescription(0, 9)).toBe(steps[0][2])
  expect(guideDescription(1, 7)).toBe(steps[1][2])
})

beforeEach(() => { localStorage.clear(); vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

it('waits through intermediate stages on reload and stays open during polling', () => {
  const { result, rerender } = renderHook(({ pending, stage }) =>
    useNavigationGuide('a', true, pending, 'project', stage),
    { initialProps: { pending: true, stage: 1 } })
  act(() => vi.advanceTimersByTime(1200))
  expect(result.current.index).toBe(-1)
  expect(result.current.showLauncher).toBe(false)
  rerender({ pending: false, stage: 5 })
  act(() => vi.advanceTimersByTime(250))
  rerender({ pending: false, stage: 9 })
  act(() => vi.advanceTimersByTime(200))
  expect(result.current.index).toBe(-1)
  act(() => vi.advanceTimersByTime(200))
  expect(result.current.index).toBe(0)
  rerender({ pending: true, stage: 9 })
  expect(result.current.index).toBe(0)
})

it('allows onboarding when a project request stalls', () => {
  const { result } = renderHook(() => useNavigationGuide('a', true, true))
  act(() => vi.advanceTimersByTime(8000))
  expect(result.current.index).toBe(0)
})

it('shows Supervisor Information immediately after Customer Requirements', () => {
  const requirements = steps.findIndex(([id]) => id === 'projectDetails')
  expect(steps[requirements + 1][0]).toBe('supervisor')
})

it('waits for profile, opens tracking, remembers completion and allows replay', () => {
  const tour = renderHook((ready: boolean) => useNavigationGuide('a', ready), { initialProps: false })
  expect(tour.result.current.index).toBe(-1)
  tour.rerender(true)
  act(() => vi.advanceTimersByTime(350))
  expect(tour.result.current.index).toBe(0)
  act(() => tour.result.current.move(5))
  expect(tour.result.current.tracking).toBe(true)
  act(() => tour.result.current.move(steps.length))
  tour.unmount()
  const { result } = renderHook(() => useNavigationGuide('a', true))
  expect(result.current.showLauncher).toBe(true)
  act(() => result.current.move(0))
  expect(result.current.index).toBe(0)
})

it('keeps dismissal separate for each client', () => {
  const { result, rerender } = renderHook((id: string) => useNavigationGuide(id, true), { initialProps: 'a' })
  act(() => result.current.move(-1))
  expect(result.current.showLauncher).toBe(true)
  rerender('b')
  act(() => vi.advanceTimersByTime(350))
  expect(result.current.index).toBe(0)
})
