// Data sectors (decision #30): one page per sector, with Notion-style toggles inside.
// `tone` picks the sector's Highlands colour (global.css .sec-*). Older topic pages redirect here (astro.config.mjs).
export const topics = [
  { slug: 'money', tone: 'harvest', title: 'Public money', question: 'Where Nyamira\'s money comes from, where it goes, and what the auditor found.', status: 'Twelve years of Controller of Budget figures, ward projects, Auditor-General findings, and how Nyamira compares', sources: ['Controller of Budget', 'County budgets and plans', 'Auditor-General'] },
  { slug: 'health', tone: 'rain', title: 'Health', question: 'Are mothers and children getting care, and where are the health facilities?', status: 'KDHS 2022 county figures, facilities by ward, health projects', sources: ['KDHS 2022', 'Kenya Master Health Facility List', 'County budgets'] },
  { slug: 'education', tone: 'tea', title: 'Schools', question: 'How many schools and learners does Nyamira have, and what is being built?', status: 'Ministry of Education 2020 statistics, KCSE candidates, ECDE and school projects; no rankings', sources: ['Ministry of Education', 'KNEC', 'County budgets'] },
  { slug: 'farming', tone: 'avocado', title: 'Farming', question: 'What are tea factories paying, and what is the county spending on farming?', status: 'Tea bonuses for six factories; crop and livestock projects; no published milk prices yet', sources: ['KTDA', 'Tea Board of Kenya', 'County budgets'] },
  { slug: 'open-data', tone: 'mist', title: 'Data and licences', question: 'Reading every figure here is free. Downloads, files and the API need a licence, free for public-interest use.', status: 'Licence tiers, downloads and live data files', sources: ['Gusii Daily'] },
];

// People and places moved from Data to Community (decision #58); same content, now at /community/people-and-places/.
export const peopleAndPlaces = { slug: 'people', tone: 'bloom', title: 'People and places', question: 'How many people live in Nyamira and in your sub-location, and what services are listed?', status: '2019 census for the county, sub-counties and all 113 sub-locations; services listed by ward', sources: ['KNBS 2019 census', 'Gusii Daily list'] };

// Where each topic page lives since the refocus (decision #110): Health and Education under Map, Money and Farming under Money, Data and licences under About.
export const topicPath = { money: '/counties/nyamira/money/', farming: '/counties/nyamira/economy/farming/', health: '/counties/nyamira/health/', education: '/counties/nyamira/schools/', 'open-data': '/about/licences/' };
