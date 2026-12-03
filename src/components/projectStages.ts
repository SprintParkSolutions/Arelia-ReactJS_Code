import { FiEdit3, FiHome, FiTool } from 'react-icons/fi'

export const stages = [
  { label: 'Design & Planning', icon: FiEdit3 },
  { label: 'Execution', icon: FiTool },
  { label: 'Handover', icon: FiHome },
]

export function getProjectStage(status?: string | null) {
  const normalizedStatus = status?.trim().replace(/\s+/g, ' ').toLowerCase()
  const index = normalizedStatus === 'completed' ? 2 : normalizedStatus === 'in progress' ? 1 : 0
  return { index, label: stages[index].label }
}
