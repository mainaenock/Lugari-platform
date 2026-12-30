import type { MediaAsset, Project } from '@/lib/types';

const post = 'https://www.facebook.com/HonNabiiNabwera/posts/';
const implementationReport = { name: 'Lugari NG-CDF implementation status report', url: 'https://lugari.ngcdf.go.ke/wp-content/uploads/2023/10/lugari.pdf' };
const credit = 'Photo supplied with the project archive. Source: Nabii Nabwera public page.';
export const photo = (name: string, alt: string, caption = credit): MediaAsset => ({
  src: '/media/' + name, alt, caption,
});
export const heroPhoto = photo('hero', 'Earthworks and a drainage crossing on the Majengo–Mugunga road in a tree-lined part of Lugari');
export const historicalRoad = post + 'pfbid0Cf6VsJqrRo4TPZqps9zGcCtdTEta2gK5jxEdFF6SYoRAWVwEzr3jt85PHnG2LD1ml';

export const bulletin = {
  name: 'Nabii Nabwera public page · November project bulletin',
  url: 'https://www.facebook.com/photo/?fbid=1645403477598250',
};
export const bulletinImage = photo('lugari-bulletin', 'The MP’s list of 13 Lugari developments ahead of the 30 November visit', 'Nabii Media Team, published 25 November 2026.');
const update = (id: string) => ({ name: 'Nabii Nabwera public page', url: post + id });
export const roadPhotos = [
  photo('lugari-graded', 'Graded earth road with a strip of loose red soil along the shoulder'),
  photo('lugari-surfaced', 'Dark road surface between red earth shoulders in Lugari'),
];

const novemberProjects: Project[] = [
  {
    slug: 'kivaywa-boys-facilities', title: 'Kivaywa Boys Senior School facilities', category: 'Education',
    location: 'Kivaywa Boys Senior School',
    summary: 'The MP reported the hostel at 70% and the twin laboratory at 90%. Work on a multipurpose facility was also underway.',
    details: [
      { heading: 'Student accommodation', text: 'The hostel figure covers construction progress. The bulletin gives no opening date or bed count.' },
      { heading: 'Laboratories and shared facilities', text: 'The twin laboratory was the furthest along at 90%. The MP gave no percentage for the multipurpose facility.' },
    ],
  },
  {
    slug: 'chekalini-market', title: 'Chekalini Market', category: 'Markets', location: 'Chekalini', ward: 'chekalini', progress: 85,
    summary: 'The MP put construction at Chekalini Market at 85% in November. The bulletin gave no date for traders to move in.',
  },
  {
    slug: 'panpaper-market', title: 'Panpaper Market', category: 'Markets', location: 'Panpaper', progress: 90,
    summary: 'The MP reported Panpaper Market at 90% in November. The update did not announce an opening date or stall allocations.',
  },
  {
    slug: 'turbo-makutano-sikhendu', title: 'Turbo–Makutano–Sikhendu Road', category: 'Roads', location: 'Turbo via Makutano to Sikhendu',
    summary: 'The MP listed work on the route linking Turbo and Sikhendu through Makutano as ongoing. The bulletin did not specify the distance surfaced.',
  },
  {
    slug: 'mwamba-stage-punda-majengo-turbo', title: 'Mwamba Stage–Punda–Majengo–Turbo Road', category: 'Roads', location: 'Mwamba Stage to Turbo',
    summary: 'Work continued on the route from Mwamba Stage through Punda and Majengo to Turbo, according to the November bulletin.',
  },
  {
    slug: 'lugari-ttc-upgrade', title: 'Lugari TTC upgrade', category: 'Education', location: 'Lugari TTC', status: 'Reported activity' as const,
    summary: 'The MP listed a KSh 100 million upgrade at Lugari Teacher Training College. The update gave no construction stage or amount spent.',
  },
  {
    slug: 'lugari-kmtc-tuition-blocks', title: 'Lugari KMTC tuition blocks', category: 'Education', location: 'Lugari KMTC',
    summary: 'The MP reported work on both phases of the tuition blocks at the Lugari campus of Kenya Medical Training College. Neither phase had a reported handover date.',
  },
  {
    slug: 'lugari-last-mile', title: 'Lugari Last Mile electricity schemes', category: 'Electricity', location: 'Lugari constituency',
    summary: 'The MP reported 31 Last Mile electricity schemes underway across Lugari. The figure counts schemes, not connected households.',
  },
].map(item => ({
  kind: 'projects', trust: 'Source reported', date: '2026-11-25', status: 'In progress',
  source: bulletin, gallery: [bulletinImage], ...item,
}));

export const projects: Project[] = [
  {
    kind: 'projects', slug: 'mavaka-comprehensive-school', title: 'Mavaka Comprehensive School Classrooms',
    ward: 'chevaywa', category: 'Education', location: 'Mavaka, Chevaywa', date: '2026-12-08', status: 'In progress', trust: 'Source reported',
    summary: 'Builders are putting up three classrooms at Mavaka Comprehensive School in Chevaywa Ward.',
    source: update('pfbid02fKtEvfUa3jQUnmeD7auYj3hjWnyhSmBotJPoLpgefDequDY4RVaCimh72uncxrykl'),
    image: photo('mavaka', 'Builders working along the low masonry walls of the Mavaka classroom block'),
    details: [{ heading: '8 December 2026', text: 'The MP’s photographs show the walls rising from the concrete floor. Doorways and partitions mark out the rooms, with more building stone stacked nearby.' }],
  },
  {
    kind: 'projects', slug: 'sipande-comprehensive-school', title: 'Sipande Comprehensive School Classrooms',
    category: 'Education', location: 'Sipande', date: '2026-12-06', status: 'In progress', trust: 'Source reported',
    summary: 'A red roof now covers the classroom block at Sipande, where the MP reported work on eight classrooms.',
    source: update('pfbid0PRiTRo2tAdriAx5H2qh2g6oQTudXXbKXQKfwz9gT5hPnjtcLoiFUUSTkBaEksr9wl'),
    image: photo('sipande', 'Workers outside the roofed classroom block at Sipande'),
    details: [{ heading: '6 December 2026', text: 'The photos show window frames and doors in place and workers along the outside wall. The MP did not announce a handover date.' }],
  },
  {
    kind: 'projects', slug: 'chevaywa-tvc', title: 'Chevaywa Technical and Vocational College expansion',
    category: 'Education', ward: 'chevaywa', location: 'Matete', date: '2026-11-30', status: 'In progress', trust: 'Source reported',
    summary: 'Chevaywa college marked the start of its engineering block as work continued on the administration block and 580-bed hostels.',
    source: update('pfbid02angrNEZigJfW3XLHuVQq2crd8W7kjYF4YDCvsdTayuaFipZYyS6u1iuzGjnLxqxml'),
    image: photo('chevaywa-visit', 'Visitors inspecting a building under construction at Chevaywa college in November'),
    gallery: [photo('chevaywa-august', 'An earlier inspection at the administration block in August 2026'), bulletinImage],
    details: [
      { heading: '30 November 2026', text: 'MP Nabii Nabwera and President William Ruto visited the new Jitume Digital Hub and inspected the administration block and hostels. They laid the foundation stone for the engineering block. The MP described the investment as KSh 350 million.' },
      { heading: '25 November 2026', text: 'The MP’s project bulletin listed work on the tuition block and student village as ongoing.' },
      { heading: 'August 2026', text: 'An earlier inspection focused on the administration block. The MP also met trainers to discuss teaching standards and support for the college.' },
    ],
  },
  ...novemberProjects,
  {
    kind: 'projects', slug: 'vuyika-comprehensive-school', title: 'Vuyika Comprehensive School Classrooms',
    category: 'Education', ward: 'chevaywa', location: 'Vuyika, Chevaywa', date: '2026-06', status: 'In progress', trust: 'Source reported',
    summary: 'A two-storey block at Vuyika Comprehensive School will house eight classrooms. The June photos show the ground-floor walls taking shape.',
    source: update('pfbid08hY3DJPazjtbQKM4xbftzB4e8Vt4fkp161ALW6EPEtmQaVcrEfSwtnAsJL7LLoHul'),
    image: photo('vuyika', 'Masons building the first walls at Vuyika Comprehensive School'),
    gallery: [photo('vuyika-walls', 'Ground-floor classroom partitions at Vuyika')],
  },
  {
    kind: 'projects', slug: 'manyonyi-solar-water-project', title: 'Manyonyi Solar Water Project',
    ward: 'lugari', category: 'Water', summary: 'A February 2026 update documented work on a solar-powered water installation in Manyonyi.',
    location: 'Manyonyi, Lugari', date: '2026-02', status: 'In progress', trust: 'Source reported',
    source: { name: 'Nabii Nabwera public page', url: post + 'pfbid0RBnB3rrDoKf9gg2bsMcxdsq54JLEdrcmFXvTzoFmcmiaxVMfLR72Q4EDwSczmoazl' },
    image: photo('manyonyi-water', 'Solar panels over a fenced water project site in Manyonyi'),
    gallery: [photo('manyonyi-water-tank', 'Circular concrete structure on the water works site'), photo('manyonyi-water-works', 'Solar panel mounting structure at the Manyonyi site')],
    keywords: ['borehole', 'water supply', 'solar'],
  },
  {
    kind: 'projects', slug: 'lukusi-electricity-project', title: 'Lukusi Electricity Project',
    ward: 'mautuma', category: 'Electricity', location: 'Lukusi, Mautuma', date: '2026-05', status: 'In progress', trust: 'Source reported',
    summary: 'The May 2026 launch update showed power poles being delivered in Lukusi. Household connection and commissioning figures are unavailable.',
    source: { name: 'Nabii Nabwera public page', url: post + 'pfbid0CmyYz5Pev5mjUshoWBd79v4SwMinnPN47Bv6n7QHVMiBSTVKvT9UZS3sXwXDKhpsl' },
    image: photo('lukusi-electricity', 'Wooden power poles loaded on a truck on a tree-lined road in Lukusi'),
    gallery: [photo('lukusi-electricity-poles', 'Delivery truck carrying wooden poles for the Lukusi electricity project')],
    keywords: ['transformer', 'power', 'rural electrification'],
  },
  {
    kind: 'projects', slug: 'kwambu-primary-school', title: 'Kwambu Primary School Classrooms',
    category: 'Education', ward: 'lwandeti', location: 'Kwambu, Lwandeti', date: '2023-12', status: 'Ready for handover', trust: 'Source reported',
    summary: 'A December 2023 update showed classroom buildings described as ready for commissioning. A later commissioning date is unavailable.',
    source: { name: 'Nabii Nabwera public page', url: post + 'pfbid02VnaXmkmUNmd8SgYsjBXdEX3hMjzswhVHUktooqjQ4h1Zj3vDjEswrLRdmAcfYpA1l' },
    image: photo('kwambu-school', 'Classroom block with blue frames and a grass verge at Kwambu Primary School'),
    gallery: [photo('kwambu-school-front', 'Front elevation of the Kwambu Primary School classroom building')],
  },
  {
    kind: 'projects', slug: 'majengo-mugunga-road', title: 'Majengo–Mugunga Road Maintenance', category: 'Roads',
    location: 'Majengo–Mugunga road', date: '2024-12', status: 'Reported activity', trust: 'Source reported',
    summary: 'A December 2024 update documented routine maintenance and drainage work on the Majengo–Mugunga route.',
    source: { name: 'Nabii Nabwera public page', url: historicalRoad },
    image: photo('majengo-road', 'Earthworks during routine maintenance on the Majengo–Mugunga road'),
  },
  {
    kind: 'projects', slug: 'mbagara-bridge-road-maintenance', title: 'Mbagara Bridge–Munge–Mugunga Road',
    category: 'Roads', location: 'Mbagara Bridge to Mugunga', date: '2025-07', status: 'Reported activity', trust: 'Source reported',
    summary: 'A July 2025 update documented routine maintenance along the route near Mbagara Bridge.',
    source: { name: 'Nabii Nabwera public page', url: post + 'pfbid0XRhh6jgSFg6Eb5mTPA7Sf4dm3QFtgdmirqGsjgVJzKAKpJsoQvvkzoipUS4MCJuMl' },
    image: photo('mbagara-road', 'Graded earth road near Mbagara Bridge with visible wheel tracks'),
  },
  {
    kind: 'projects', slug: 'manyonyi-stend-kisa-road', title: 'Manyonyi–Stend–Kisa Road Works',
    category: 'Roads', ward: 'lugari', location: 'Manyonyi–Stend–Kisa route', date: '2026-03', status: 'Reported activity', trust: 'Source reported',
    summary: 'Routine maintenance was reported in March 2026. The record covers the work shown in that update.',
    source: { name: 'Nabii Nabwera public page', url: post + 'pfbid05H6pf4369ZAdGwHCtyQPsB6CVRDxbgzrTeGZJJbpB2ysX4v6E2z1xLd4TZ7qce5wl' },
    image: photo('manyonyi-road', 'Freshly graded red earth on the Manyonyi–Stend–Kisa road'),
  },
  {
    kind: 'projects', slug: 'muyugi-primary-school', title: 'Muyugi Primary School Classrooms',
    category: 'Education', location: 'Muyugi, Lugari', date: '2023-12-15', status: 'Reported activity', trust: 'Source reported',
    summary: 'The photo archive documents classroom buildings at Muyugi Primary School. The source gives limited information about the scope and funding.',
    source: { name: 'Nabii Nabwera public page', url: post + 'pfbid0ht33ZUgxtHm7618gj8saiYg1nyvvK6RDVna15E9Uk4n4baxVgppox3etqSQRFXBRl' },
    image: photo('muyugi-school', 'Orange classroom block and covered exterior walkway at Muyugi Primary School'),
    gallery: [photo('muyugi-earthen', 'An earth-walled building at Muyugi Primary School'), photo('muyugi-school-grounds', 'School grounds and shelter at Muyugi Primary School')],
  },
  {
    kind: 'projects', slug: 'mahiga-comprehensive-school', title: 'Mahiga Comprehensive School Construction',
    category: 'Education', date: '2024-12', status: 'In progress', trust: 'Source reported',
    summary: 'The 2024 archive shows construction work at Mahiga Comprehensive School. The update described the work as underway.',
    source: { name: 'Nabii Nabwera public page', url: post + 'pfbid091ZBNjvQB5YvjZ7tSKuiBpe8QoU8758wzvFa21SV2uW6QMCnfjtM29RbxzRwJpXWl' },
    image: photo('mahiga-school', 'Multi-storey school building under construction with open window frames'),
  },
  {
    kind: 'projects', slug: 'maturu-comprehensive-school', title: 'Maturu Comprehensive School Construction', ward: 'lwandeti',
    category: 'Education', date: '2024-12', status: 'In progress', trust: 'Source reported',
    summary: 'A December 2024 update showed partially built classroom walls at Maturu Comprehensive School.',
    source: { name: 'Nabii Nabwera public page', url: post + 'pfbid0aSmNJNt4bEWu67rEUtCMM2ktL9mnPU2dDWXa8idL3d7rySJHvtHkrYUHS4WGrxt7l' },
    image: photo('maturu-school', 'Unfinished masonry classroom walls at Maturu Comprehensive School'),
  },
  {
    kind: 'projects', slug: 'st-cecilia-girls-school-mautuma', title: 'St Cecilia Girls High School Construction',
    ward: 'mautuma', category: 'Education', date: '2024', status: 'In progress', trust: 'Source reported',
    summary: 'A 2024 update documented construction at St Cecilia Girls High School in Mautuma.',
    source: { name: 'Nabii Nabwera public page', url: post + 'pfbid0DqF2jmoDjRHWotq3a57JE2KGCW8YjExHqJrD9XdqbBCTg349QgzfZ558sY57t7TUl' },
    image: photo('st-cecilia-school', 'School building under construction at St Cecilia Girls High School'),
  },
  {
    kind: 'projects', slug: 'sosiani-primary-school', title: 'Sosiani Primary School Building',
    category: 'Education', date: '2022-12-29', status: 'Completed', trust: 'Source reported',
    ward: 'lumakanda', organization: 'Lugari NG-CDF',
    summary: 'A 2022 photo update reported that the school building had been officially opened.',
    source: { name: 'Nabii Nabwera public page', url: post + 'pfbid0krb2xTXmsQ71kvSKc2Gj4Q9cnxBZaLHxzxssKoTLFHhNq8SN6AtDoHe1n47FEQhel' },
    image: photo('sosiani-school', 'Completed school building with a Lugari NG-CDF sign at Sosiani Primary School'),
  },
  {
    kind: 'projects', slug: 'chekalini-water-project', title: 'Chekalini Water Project', ward: 'chekalini',
    category: 'Water', organization: 'County Government of Kakamega', funding: 'County Government of Kakamega',
    location: 'Chekalini Dam', date: '2021', status: 'In progress', trust: 'Official source',
    summary: 'A county inspection report described a project to draw, treat and distribute water from Chekalini Dam. The status reflects that historical update.',
    source: { name: 'County Government of Kakamega', url: 'https://kakamega.go.ke/governor-oparanya-inspects-county-projects-in-lugari/' },
  },
  {
    kind: 'projects', slug: 'lugari-township-school-rainwater-tank-2022', title: 'Lugari Township Primary School Rainwater Tank',
    category: 'Water', location: 'Lugari Township Primary School', date: '2022-06-30', trust: 'Official source', status: 'Completed',
    funding: 'Lugari NG-CDF', price: 228481, estimatedCost: 228481, financialYear: '2021/22',
    summary: 'The 2021/22 implementation report records a 10,000-litre rainwater tank with a base and fittings as complete.',
    source: implementationReport, details: [{ heading: '23 April 2022 · Listed completion date', text: 'The June 2022 report records the installation as in use.' }],
  },
  {
    kind: 'projects', slug: 'kwambu-classroom-2022', title: 'Kwambu Primary School Classroom, 2021/22',
    category: 'Education', ward: 'lwandeti', date: '2022-06-30', trust: 'Official source', status: 'Completed',
    funding: 'Lugari NG-CDF', price: 900000, estimatedCost: 900000, financialYear: '2021/22',
    summary: 'The 2021/22 report lists a classroom for 45 learners as complete and in use. The December 2023 photos are catalogued as a separate update.',
    source: implementationReport, details: [{ heading: '30 May 2022 · Listed completion date', text: 'The June 2022 report records the classroom as complete and in use.' }],
  },
  {
    kind: 'projects', slug: 'maturu-secondary-dormitory-2021', title: 'Maturu Secondary School Dormitory Renovation',
    category: 'Education', location: 'Maturu Secondary School', date: '2022-06-30', trust: 'Official source', status: 'Completed',
    funding: 'Lugari NG-CDF emergency allocation', price: 500000, estimatedCost: 500000, financialYear: '2021/22',
    summary: 'The June 2022 report lists repairs to a dormitory at Maturu Secondary School, including work on the roof and interior finishes.',
    source: implementationReport, details: [{ heading: '30 November 2021 · Listed completion date', text: 'The report records the repaired dormitory as in use.' }],
  },
];
