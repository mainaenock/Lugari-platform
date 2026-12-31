import type { Project, ProjectFact } from './types';
import { money } from './format';

export function projectFacts(project:Project): ProjectFact[] {
  if (project.facts) return project.facts;
  const rows:ProjectFact[] = [];
  function add(label:string,value?:string | number) {
    if (value === undefined || (typeof value === 'string' && !value.trim())) return;
    rows.push({label,value:typeof value === 'number' ? money(value) : value});
  }
  add('Implementing institution',project.organization);
  add('Funding source',project.funding);
  add(project.estimatedCost === undefined ? 'Approved budget' : 'Published allocation',project.price);
  add('Published estimated cost',project.estimatedCost);
  add('Recorded spending',project.spent);
  add('Financial year',project.financialYear);
  return rows;
}
