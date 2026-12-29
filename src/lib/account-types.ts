// Resident access is implicit. Keep the original single-role values for existing accounts.
export const profileKinds = ['resident', 'business', 'employer', 'business_employer'];

export function profileKind(business:boolean, employer:boolean) {
  if (business && employer) return 'business_employer';
  return business ? 'business' : employer ? 'employer' : 'resident';
}

export function advertCategories(kind:string|null):string[] {
  switch (kind) {
    case 'business': return ['businesses'];
    case 'employer': return ['jobs'];
    case 'business_employer': return ['businesses','jobs'];
    default: return [];
  }
}
