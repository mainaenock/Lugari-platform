import { constituencySource, countySource } from '@/lib/tenant';
import type { Resource } from '@/lib/types';
import { bulletin, bulletinImage, photo, projects, roadPhotos } from './projects';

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
    kind: 'schools' as const, slug: project.slug, title: project.title.replace(/ (Classrooms|Construction|Building|facilities|expansion|upgrade|tuition blocks)$/, ''),
    summary: 'Find the published source and development records for this school. Contact and enrolment details are unavailable in this directory.',
    category: /College|TTC|KMTC/.test(project.title) ? 'College' : /High School|Senior School/.test(project.title) ? 'Secondary' : 'Primary & junior school', ward: project.ward,
    trust: project.trust, source: project.source, image: project.image, date: project.date, location: project.location,
  })),
  { kind: 'schools', slug: 'lake-basin-comprehensive-school', title: 'Lake Basin Comprehensive School', category: 'Primary & junior school', ward: 'lugari', trust: 'Source reported', date: '2025-03-13',
    summary: 'A March 2025 public post documented eight classrooms described as ready for handover.',
    source: { name: 'Nabii Nabwera public page', url: 'https://www.facebook.com/photo/?fbid=1095668812571722&set=a.313737234098221' } },
];

export const stories: Resource[] = [
  { kind: 'news', slug: 'lugari-classrooms-december', title: 'Classroom work advances at Mavaka and Sipande', category: 'Education', date: '2026-12-08',
    trust: 'Source reported', source: projects.find(p => p.slug === 'mavaka-comprehensive-school')!.source,
    summary: 'Walls are rising at Mavaka in Chevaywa Ward. At Sipande, the classroom block already has a roof.',
    details: projects.filter(p => ['mavaka-comprehensive-school', 'sipande-comprehensive-school'].includes(p.slug))
      .map(p => ({ heading: p.title, text: p.summary })),
    image: photo('mavaka', 'Mavaka classroom walls on 8 December'),
    gallery: [photo('sipande', 'The Sipande classroom block on 6 December')] },
  { kind: 'news', slug: 'lugari-road-photos', title: 'Lugari roadworks in pictures', category: 'Roads', date: '2026-11-25',
    image: roadPhotos[1], gallery: [roadPhotos[0]], trust: 'Source reported',
    source: { name: 'Nabii Nabwera public page', url: 'https://www.facebook.com/HonNabiiNabwera/posts/pfbid028LwZhChxVkgQzAEuQWpkG8P1aDz2XdmGUuJxUjZAvHfpFf8QZxtoUWiFeKG4Hb2Hl' },
    summary: 'These photos compare stages of road surfacing. The MP did not confirm whether they show the same stretch.',
    details: [{ heading: 'Where were the photos taken?', text: 'Nabii Nabwera shared both views on 25 November. His caption does not name the road or confirm that these are the same stretch. The photos alone cannot establish which route is complete.' }] },
  { kind: 'news', slug: 'lugari-november-projects', title: 'Chekalini Market at 85% and Panpaper at 90%, MP reports', category: 'Markets', date: '2026-11-25',
    trust: 'Source reported', source: bulletin, gallery: [bulletinImage],
    summary: 'Nabii Nabwera’s November bulletin covers two markets, school buildings, roads and electricity across Lugari.',
    details: [
      { heading: 'Markets', text: 'The MP put Chekalini Market at 85% and Panpaper Market at 90%. The bulletin gives no opening dates.' },
      { heading: 'Education', text: 'At Kivaywa Boys, the hostel stood at 70% and the twin laboratory at 90%. Work continued on the multipurpose facility. The bulletin also lists the Chevaywa college expansion, a KSh 100 million upgrade at Lugari TTC and two phases of tuition blocks at Lugari KMTC.' },
      { heading: 'Roads and electricity', text: 'The MP reported ongoing work along Turbo–Makutano–Sikhendu and Mwamba Stage–Punda–Majengo–Turbo. He also listed 31 Last Mile electricity schemes underway.' },
    ] },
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
