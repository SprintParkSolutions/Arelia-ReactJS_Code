import { describe, expect, it } from 'vitest'
import { buildSupportCaseOptions, findCaseProject } from './supportCaseProjects'

const opportunity = { id: '006000000000001AAA', name: 'Dining Hall' }
const project = { id: 'a01000000000001AAA', name: opportunity.name, opportunityId: '006000000000001' }
const unrelatedOpportunity = { id: '006000000000002AAA', name: opportunity.name }

describe('support case projects', () => {
  it('offers the Opportunity before a Project exists', () => {
    expect(buildSupportCaseOptions([], [opportunity])).toEqual([{ ...opportunity, kind: 'opportunity' }])
  })

  it('replaces the linked Opportunity and groups historical and new cases under the Project', () => {
    const options = buildSupportCaseOptions(
      [{ id: project.id, name: project.name }, project],
      [opportunity, unrelatedOpportunity],
    )
    expect(options).toEqual([{ ...project, kind: 'project' }, { ...unrelatedOpportunity, kind: 'opportunity' }])
    expect(findCaseProject(options, opportunity.id)?.id).toBe(project.id)
    expect(findCaseProject(options, project.id)?.id).toBe(project.id)
    expect(findCaseProject(options, unrelatedOpportunity.id)?.id).toBe(unrelatedOpportunity.id)
    expect(findCaseProject(options, undefined, project.name)).toBeUndefined()
  })
})
