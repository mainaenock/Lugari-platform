import { constituencySource, countySource } from '@/lib/tenant';
import type { Resource } from '@/lib/types';
import { photo, projects } from './projects';

export const officialBursary = 'https://lugari.ngcdf.go.ke/wp-content/uploads/2021/07/LUGARI-CDF-BURSARY-APPLICATION-FORM.pdf';

const bursary: Resource = {
  kind: 'opportunities', slug: 'lugari-ng-cdf-bursary-guide', title: 'Lugari NG-CDF Bursary Guide', category: 'Bursary',
  trust: 'Official source', organization: 'Lugari NG-CDF', source: { name: 'Lugari NG-CDF application form', url: officialBursary },
  summary: 'Find the official Lugari NG-CDF bursary form and check current intake dates and requirements with the constituency office.',
  keywords: ['financing', 'school fees', 'education', 'student'], href: officialBursary,
  details: [{ heading: 'Before you apply', text: 'Confirm the current intake, eligibility and submission point on the official site. The form linked here is a publicly available reference copy.' }, { heading: 'Submitting documents', text: 'Use the official submission process. Keep copies of your documents and any acknowledgement from the office.' }],
};

const schools: Resource[] = [
  ...projects.filter(project => project.category === 'Education' && project.trust === 'Source reported').map(project => ({
    kind: 'schools' as const, slug: project.slug, title: project.title.replace(/ (Classrooms|Construction|Building)$/, ''),
    summary: 'Find the published source and development records for this school. Contact and enrolment details are unavailable in this directory.',
    category: project.title.includes('High School') ? 'Secondary' : 'Primary & junior school', ward: project.ward,
    trust: project.trust, source: project.source, image: project.image, date: project.date, location: project.location,
  })),
  { kind: 'schools', slug: 'lake-basin-comprehensive-school', title: 'Lake Basin Comprehensive School', category: 'Primary & junior school', ward: 'lugari', trust: 'Source reported', date: '2025-03-13',
    summary: 'A March 2025 public post documented eight classrooms described as ready for handover.',
    source: { name: 'Nabii Nabwera public page', url: 'https://www.facebook.com/photo/?fbid=1095668812571722&set=a.313737234098221' } },
];

export const stories: Resource[] = [
  { kind: 'news', slug: 'get-to-know-your-lugari-ward', title: 'Get to know your Lugari ward', category: 'Community', date: '2026-11-20',
    image: photo('mbagara-road', 'The road near Mbagara Bridge in Lugari'),
    summary: 'Lugari has six wards. Use the ward directory to find local development records and take part in community conversations.',
    trust: 'Official source', source: { name: 'County Government of Kakamega', url: countySource },
    details: [{ heading: 'The six wards', text: 'Lumakanda, Lugari, Mautuma, Chekalini, Chevaywa and Lwandeti make up Lugari constituency.' }] },
  { kind: 'news', slug: 'finding-lugari-bursary-information', title: 'Where to find Lugari bursary information', category: 'Education', date: '2026-11-20',
    image: photo('kwambu-school', 'Classrooms at Kwambu Primary School'),
    summary: 'Start with the official application form and confirm the current intake before sending any documents.',
    trust: 'Official source', source: { name: 'Lugari NG-CDF', url: officialBursary } },
  { kind: 'news', slug: 'football-tournament-launch-2022', title: 'From the archive: Lugari football tournament launch', category: 'Sports', date: '2022-12-26',
    summary: 'Photos from December 2022 show residents gathered for the launch of a local football tournament.',
    trust: 'Source reported', source: { name: 'Nabii Nabwera public page', url: 'https://www.facebook.com/HonNabiiNabwera/posts/pfbid0EB7rQfACh8MF9DEizS3vmkCJKsyeKsHvMqwq9X72CJgDHBKkGT8Mstn3pEUy78vNl' },
    image: photo('football', 'Residents gathered around an outdoor field during the Lugari football tournament launch') },
  { kind: 'news', slug: 'ward-volleyball-archive', title: 'From the archive: Volleyball picks up at ward level', category: 'Sports', date: '2023-12',
    summary: 'A December 2023 photo update documented a ward volleyball tournament round.',
    trust: 'Source reported', source: { name: 'Nabii Nabwera public page', url: 'https://www.facebook.com/HonNabiiNabwera/posts/pfbid0vFYg2EwN7Y2sCNVEjhmsKEH9NRs8jugJ78ioPaSjH9Xgvn4qvrQxR2ebXzSxeYTjl' },
    image: photo('volleyball', 'Players on opposite sides of a net during an outdoor Lugari volleyball match') },
];

const organizations: Resource[] = [
  { kind: 'organizations', slug: 'lugari-ng-cdf', title: 'Lugari NG-CDF', category: 'Public office', ward: 'lumakanda', trust: 'Official source',
    source: { name: 'Official constituency website', url: 'https://lugari.ngcdf.go.ke/' }, summary: 'Constituency development fund information, bursary forms and historical project records.' },
  { kind: 'organizations', slug: 'kakamega-county-government', title: 'County Government of Kakamega', category: 'County government', trust: 'Official source',
    source: { name: 'County Government of Kakamega', url: 'https://kakamega.go.ke/' }, summary: 'County public services, development notices, plans and public participation information.' },
];

export const resources: Resource[] = [
  ...projects, bursary, ...schools, ...organizations, ...stories,
];

export const references = [
  { name: 'Lugari NG-CDF · Constituency and wards', url: constituencySource },
  { name: 'County Government of Kakamega · Constituency directory', url: countySource },
  { name: 'Lugari NG-CDF · Historical project implementation status', url: 'https://lugari.ngcdf.go.ke/wp-content/uploads/2023/10/lugari.pdf' },
  { name: 'Lugari NG-CDF · Bursary form', url: officialBursary },
  { name: 'Nabii Nabwera public page · Historical project posts', url: 'https://www.facebook.com/HonNabiiNabwera' },
];
