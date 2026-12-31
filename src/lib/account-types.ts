// Resident access is implicit. Keep the original single-role values for existing accounts.
export const profileKinds = ['resident', 'business', 'employer', 'business_employer'];

export function validPublicName(name:string) {
  return /^[\p{L}\p{M} .’'0-9-]{2,50}$/u.test(name) && /\p{L}/u.test(name) &&
    !/official|lugari\s*\.?\s*ke|staff|admin|moderator|serikali|rasmi/i.test(name);
}

export function mobileNumber(input:string) {
  const phone = input.replace(/[\s()-]/g,'').replace(/^(?:0|\+?254)/,'+254');
  return /^\+254[17]\d{8}$/.test(phone) ? phone : '';
}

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
