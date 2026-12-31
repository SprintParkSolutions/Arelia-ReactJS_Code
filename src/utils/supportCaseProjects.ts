type SupportProject = { id: string; name: string; opportunityId?: string }
export type SupportCaseOption = SupportProject & { kind: 'project' | 'opportunity' }

const salesforceId = /^[a-z\d]{15}(?:[a-z\d]{3})?$/i

function recordKey(id: string) {
  return salesforceId.test(id) ? id.slice(0, 15) : id
}

export function buildSupportCaseOptions(
  projects: SupportProject[],
  opportunities: Pick<SupportProject, 'id' | 'name'>[],
): SupportCaseOption[] {
  const projectOptions = new Map<string, SupportCaseOption>()
  const linkedOpportunities = new Set<string>()
  for (const project of projects) {
    if (!project.id || project.id === project.name || project.id.startsWith('006')) continue
    const key = recordKey(project.id)
    const existing = projectOptions.get(key)
    const opportunityId = project.opportunityId || existing?.opportunityId
    if (opportunityId) linkedOpportunities.add(recordKey(opportunityId))
    projectOptions.set(key, { ...(existing || project), kind: 'project', opportunityId })
  }
  const opportunityOptions = new Map<string, SupportCaseOption>()
  for (const opportunity of opportunities) {
    const key = recordKey(opportunity.id)
    if (!linkedOpportunities.has(key)) {
      opportunityOptions.set(key, { ...opportunity, kind: 'opportunity' })
    }
  }
  return [...projectOptions.values(), ...opportunityOptions.values()]
}

export function findSupportCaseOption(options: SupportCaseOption[], id?: string) {
  if (!id) return undefined
  const key = recordKey(id)
  return options.find(option => recordKey(option.id) === key) ||
    options.find(option => option.opportunityId && recordKey(option.opportunityId) === key)
}

export function findCaseProject(options: SupportCaseOption[], projectId?: string, projectName?: string) {
  const match = findSupportCaseOption(options, projectId)
  if (match || (projectId && salesforceId.test(projectId))) return match

  // Older case responses can contain a name in place of a record ID.
  const name = (projectName || projectId)?.trim().replace(/\s+/g, ' ').replace(/-+$/g, '').toLowerCase()
  if (!name) return undefined
  const matches = options.filter(option =>
    option.name.trim().replace(/\s+/g, ' ').replace(/-+$/g, '').toLowerCase() === name,
  )
  return matches.length === 1 ? matches[0] : undefined
}
