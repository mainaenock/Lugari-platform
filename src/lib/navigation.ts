export const primaryLinks = [
  ['Home', '/'], ['News', '/news/'], ['Chat', '/community/groups/'], ['My ward', '/wards/'], ['Services', '/services/'], ['Projects', '/projects/'],
] as const;

export function sectionFor(path: string) {
  const section = path.split('/')[1];
  if (!section) return '/';
  if (section === 'announcements' || (section === 'community' && !path.startsWith('/community/issues'))) return '/community/groups/';
  if (section === 'wards') return '/wards/';
  if (['news', 'events', 'alerts', 'live'].includes(section)) return '/news/';
  if (['projects', 'data', 'reports', 'commitments'].includes(section)) return '/projects/';
  if (['search', 'portal', 'account', 'admin', 'sign-in', 'register'].includes(section)) return undefined;
  return '/services/';
}

export const groups = [
  { id: 'education', label: 'Education', title: 'Education', links: [
    ['Bursary forms', '/education/'], ['Find a school', '/schools/'],
    ['Scholarships', '/opportunities/?category=Scholarship'], ['Training', '/opportunities/?category=Training'],
  ] },
  { id: 'jobs', label: 'Jobs', title: 'Jobs and opportunities', links: [
    ['Find a job', '/jobs/'], ['Attachments', '/opportunities/?category=Attachment'],
    ['Tenders', '/opportunities/?category=Tender'], ['All opportunities', '/opportunities/'],
  ] },
  { id: 'farming', label: 'Farming', title: 'Farming', links: [
    ['Market prices and training', '/agriculture/'], ['Farm supplies', '/businesses/?category=Agrovet'],
    ['Livestock and produce', '/marketplace/'],
  ] },
  { id: 'business', label: 'Business', title: 'Business and trade', links: [
    ['Find a business', '/businesses/'], ['Find a skilled worker', '/talent/'], ['Marketplace', '/marketplace/'],
  ] },
  { id: 'government', label: 'Government', title: 'Government and leadership', links: [
    ['Local leaders', '/leadership/'], ['Public offices and groups', '/organizations/'],
    ['Request an appointment', '/appointments/'], ['Have your say', '/public-participation/'],
  ] },
  { id: 'community', label: 'Chat', title: 'Chat', links: [
    ['Chat', '/community/groups/'], ['All Lugari', '/community/'], ['Development projects', '/projects/'],
    ['Events', '/events/'], ['Culture and community', '/community/culture/'], ['Sports', '/sports/'],
    ['Lugari Live', '/live/'], ['Announcements', '/announcements/'],
  ] },
  { id: 'help', label: 'Help', title: 'Help and reporting', links: [
    ['Report a problem', '/report/'], ['Track a report', '/report/status/'], ['Reported problems', '/community/issues/'],
    ['Suggest a correction', '/corrections/'], ['Phone services (USSD demo)', '/access/ussd/'], ['Contact', '/contact/'],
  ] },
] as const;

export const newsLinks = [
  ['Important notices', '/alerts/'], ['Announcements', '/announcements/'], ['Events', '/events/'], ['Lugari Live', '/live/'],
] as const;
export const projectLinks = [
  ['Project records', '/data/projects/'], ['Promises and progress', '/commitments/'],
  ['Lugari in numbers', '/data/'], ['Annual report', '/reports/state-of-lugari/'],
] as const;

export const privateGroups = {
  account: [['Overview', ''], ['My ward', 'my-ward'], ['Reports', 'reports'], ['Saved items', 'saved'], ['Notifications', 'notifications'], ['Subscriptions', 'subscriptions'], ['Privacy', 'privacy'], ['Edit profile', 'settings']],
  portal: [['Dashboard', 'dashboard'], ['Cases', 'cases'], ['Projects', 'projects'], ['Publishing', 'content'], ['Campaigns', 'campaigns'], ['Calendar', 'calendar'], ['Appointments', 'appointments'], ['Public participation', 'public-participation'], ['Weekly brief', 'ai-brief'], ['Analytics', 'analytics'], ['Team', 'team'], ['Media', 'media']],
  admin: [['Dashboard', 'dashboard'], ['Moderation', 'moderation'], ['Verification', 'verification'], ['Advertising', 'ads'], ['Audit log', 'audit'], ['Tenants', 'tenants'], ['Media', 'media']],
} as const;

export const footerLinks = [
  ['My account', '/account/'], ['Report', '/report/'], ['Track report', '/report/status/'], ['Ward alerts', '/account/subscriptions/'],
  ['About', '/about/'], ['Sources', '/sources/'], ['Privacy', '/privacy/'], ['Terms', '/terms/'],
  ['Contact', '/contact/'], ['Advertise', '/advertise/'], ['Corrections', '/corrections/'], ['Accessibility', '/accessibility/'],
] as const;
