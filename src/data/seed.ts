import type { BusinessProfile, EmployeeProfile, Notification, Review } from '../lib/types'

// ---------------------------------------------------------------------------
// Businesses
// ---------------------------------------------------------------------------

export const businesses: BusinessProfile[] = [
  {
    id: 'biz_steelcity',
    type: 'business',
    name: 'Steel City Tap Company',
    headline: 'Custom printing, signs & press embroidery — Pittsburgh, PA',
    location: 'Pittsburgh, PA',
    avatarColor: '#15803d',
    initials: 'SC',
    industry: 'Printing & Signage',
    size: '11–50 employees',
    hiring: true,
    verified: true,
    about:
      'Steel City Tap Company is a full-service print shop specializing in custom apparel printing, dimensional signage, and press embroidery. We are a tight-knit crew that takes pride in craftsmanship, on-time delivery, and treating our people right.',
    openRoles: [
      { id: 'r1', title: 'Screen Printer', type: 'Full-time', pay: '$22–$28/hr' },
      { id: 'r2', title: 'Embroidery Machine Operator', type: 'Full-time', pay: '$20–$25/hr' },
      { id: 'r3', title: 'Sign Installer', type: 'Full-time', pay: '$24–$30/hr' },
    ],
    memberSince: 'Jan 2025',
  },
  {
    id: 'biz_riverside',
    type: 'business',
    name: 'Riverside Auto Body',
    headline: 'Collision repair & refinishing done right, the first time',
    location: 'Cleveland, OH',
    avatarColor: '#0f766e',
    initials: 'RA',
    industry: 'Automotive Repair',
    size: '11–50 employees',
    hiring: true,
    verified: true,
    about:
      'Family-owned collision center known for flawless paint work. We invest in our prep and paint crew because a great finish starts with great sanding.',
    openRoles: [{ id: 'r1', title: 'Paint Prep / Sander', type: 'Full-time', pay: '$21–$27/hr' }],
    memberSince: 'Feb 2025',
  },
  {
    id: 'biz_keystone',
    type: 'business',
    name: 'Keystone Fabrication & Welding',
    headline: 'Structural steel and custom metal fabrication',
    location: 'Youngstown, OH',
    avatarColor: '#334155',
    initials: 'KF',
    industry: 'Metal Fabrication',
    size: '51–200 employees',
    hiring: false,
    verified: true,
    about:
      'Precision fabrication shop serving commercial and industrial clients across the tri-state region. Safety-first culture with strong apprenticeship programs.',
    openRoles: [],
    memberSince: 'Mar 2025',
  },
  {
    id: 'biz_summit',
    type: 'business',
    name: 'Summit Home Renovations',
    headline: 'High-end residential remodels & finish carpentry',
    location: 'Pittsburgh, PA',
    avatarColor: '#b45309',
    initials: 'SR',
    industry: 'Construction',
    size: '11–50 employees',
    hiring: true,
    verified: false,
    about:
      'Boutique remodeling company focused on kitchens, baths, and custom built-ins. We hire craftspeople who care about the details.',
    openRoles: [{ id: 'r1', title: 'Finish Carpenter', type: 'Full-time', pay: '$28–$36/hr' }],
    memberSince: 'Apr 2025',
  },
  {
    id: 'biz_brightpath',
    type: 'business',
    name: 'BrightPath Digital',
    headline: 'Remote-first customer experience & support teams',
    location: 'Remote (US)',
    avatarColor: '#1d4ed8',
    initials: 'BP',
    industry: 'Software & Services',
    size: '51–200 employees',
    hiring: true,
    verified: true,
    about:
      'We build and staff remote support teams for growing software companies. Accountability and clear communication are the core of how we work.',
    openRoles: [{ id: 'r1', title: 'Remote Support Specialist', type: 'Full-time', pay: '$20–$24/hr' }],
    memberSince: 'May 2025',
  },
]

// ---------------------------------------------------------------------------
// Employees
// ---------------------------------------------------------------------------

export const employees: EmployeeProfile[] = [
  {
    id: 'emp_marcus',
    type: 'employee',
    name: 'Marcus Reyes',
    headline: 'Auto Body Sander & Paint Prep Technician',
    location: 'Cleveland, OH',
    avatarColor: '#0369a1',
    initials: 'MR',
    trade: 'Auto Body / Paint Prep',
    openToWork: true,
    verified: true,
    about:
      'Ten years making metal ready for a mirror finish. I show up early, keep a clean booth, and I do not cut corners on prep. Looking for a shop that values quality work.',
    skills: [
      { name: 'Block Sanding', endorsements: 34 },
      { name: 'Body Filler / Bondo', endorsements: 28 },
      { name: 'Surface Prep', endorsements: 41 },
      { name: 'Masking & Taping', endorsements: 19 },
      { name: 'Dust-Free Finishing', endorsements: 22 },
    ],
    history: [
      {
        id: 'h1',
        title: 'Paint Prep / Sander',
        org: 'Riverside Auto Body',
        orgId: 'biz_riverside',
        start: 'Jun 2022',
        end: 'Present',
        summary: 'Lead prep tech on high-value collision jobs. Zero paint-fault rework in 2025.',
      },
      {
        id: 'h2',
        title: 'Body Technician',
        org: 'Lakeside Collision',
        start: 'Mar 2016',
        end: 'May 2022',
        summary: 'Full-panel prep and finishing across a 6-bay shop.',
      },
    ],
    memberSince: 'Feb 2025',
  },
  {
    id: 'emp_denise',
    type: 'employee',
    name: 'Denise Okafor',
    headline: 'Screen Printer & Embroidery Machine Operator',
    location: 'Pittsburgh, PA',
    avatarColor: '#7c3aed',
    initials: 'DO',
    trade: 'Printing & Embroidery',
    openToWork: false,
    verified: true,
    about:
      'Production printer who loves a crisp registration and a perfectly digitized stitch file. Comfortable running six-color automatics and multi-head embroidery.',
    skills: [
      { name: 'Screen Printing', endorsements: 30 },
      { name: 'Embroidery Digitizing', endorsements: 25 },
      { name: 'Color Separation', endorsements: 18 },
      { name: 'Press Setup', endorsements: 21 },
    ],
    history: [
      {
        id: 'h1',
        title: 'Screen Printer',
        org: 'Steel City Tap Company',
        orgId: 'biz_steelcity',
        start: 'Mar 2025',
        end: 'Present',
        summary: 'Runs the automatic press and lead on rush apparel orders.',
      },
    ],
    memberSince: 'Feb 2025',
  },
  {
    id: 'emp_tyler',
    type: 'employee',
    name: 'Tyler Brooks',
    headline: 'Remote Customer Support Specialist',
    location: 'Columbus, OH',
    avatarColor: '#be123c',
    initials: 'TB',
    trade: 'Customer Support',
    openToWork: true,
    verified: false,
    about:
      'Support specialist focused on email and chat. Working through a rough stretch and rebuilding my track record — every review here has two sides and I stand by my response.',
    skills: [
      { name: 'Zendesk', endorsements: 12 },
      { name: 'Live Chat', endorsements: 9 },
      { name: 'De-escalation', endorsements: 7 },
    ],
    history: [
      {
        id: 'h1',
        title: 'Remote Support Specialist',
        org: 'BrightPath Digital',
        orgId: 'biz_brightpath',
        start: 'Jan 2026',
        end: 'Jun 2026',
        summary: 'Tier-1 email and chat support for a SaaS client.',
      },
    ],
    memberSince: 'Jan 2026',
  },
  {
    id: 'emp_aisha',
    type: 'employee',
    name: 'Aisha Nkemdirim',
    headline: 'Sign Fabricator & Installer',
    location: 'Pittsburgh, PA',
    avatarColor: '#0d9488',
    initials: 'AN',
    trade: 'Signage & Fabrication',
    openToWork: true,
    verified: true,
    about:
      'Channel letters, dimensional signage, and clean installs at height. OSHA-30 certified and never dropped a deadline.',
    skills: [
      { name: 'Channel Letters', endorsements: 20 },
      { name: 'CNC Routing', endorsements: 16 },
      { name: 'Aerial Install', endorsements: 24 },
      { name: 'Blueprint Reading', endorsements: 14 },
    ],
    history: [
      {
        id: 'h1',
        title: 'Sign Fabricator',
        org: 'Keystone Fabrication & Welding',
        orgId: 'biz_keystone',
        start: 'Aug 2023',
        end: 'Present',
        summary: 'Builds and installs large-format exterior signage.',
      },
    ],
    memberSince: 'Mar 2025',
  },
  {
    id: 'emp_jordan',
    type: 'employee',
    name: 'Jordan Hale',
    headline: 'Finish Carpenter & Cabinet Maker',
    location: 'Pittsburgh, PA',
    avatarColor: '#a16207',
    initials: 'JH',
    trade: 'Carpentry',
    openToWork: false,
    verified: true,
    about:
      'Custom built-ins, trim, and cabinetry with furniture-grade finishes. I measure twice and I clean up after myself.',
    skills: [
      { name: 'Finish Carpentry', endorsements: 33 },
      { name: 'Cabinet Making', endorsements: 27 },
      { name: 'Trim & Molding', endorsements: 22 },
    ],
    history: [
      {
        id: 'h1',
        title: 'Finish Carpenter',
        org: 'Summit Home Renovations',
        orgId: 'biz_summit',
        start: 'Sep 2024',
        end: 'Present',
        summary: 'Lead carpenter on high-end kitchen and built-in projects.',
      },
    ],
    memberSince: 'Apr 2025',
  },
]

// ---------------------------------------------------------------------------
// Reviews — the heart of Reputable. These include every status so the
// challenge / pushback flow is visible end to end.
// ---------------------------------------------------------------------------

export const reviews: Review[] = [
  // Steel City Tap → Denise (glowing)
  {
    id: 'rev_1',
    authorId: 'biz_steelcity',
    subjectId: 'emp_denise',
    direction: 'business_to_employee',
    relationship: 'Screen Printer · Mar 2025 – Present',
    ratings: { reliability: 5, workQuality: 5, attitude: 5, communication: 4, teamwork: 5 },
    title: 'Every shop owner wishes they had a Denise',
    body: 'Denise is the person I trust with our biggest rush orders. Registration is dead-on, she keeps the press area spotless, and she mentors the newer printers without being asked. Great work, great person, great fit.',
    wouldRecommend: true,
    date: '2026-07-18',
    status: 'verified',
    helpful: 12,
  },
  // Denise → Steel City Tap (employee reviews her employer — mostly positive)
  {
    id: 'rev_2',
    authorId: 'emp_denise',
    subjectId: 'biz_steelcity',
    direction: 'employee_to_business',
    relationship: 'Screen Printer · Mar 2025 – Present',
    ratings: { management: 5, workEnvironment: 4, compensation: 4, culture: 5, growth: 4 },
    title: 'Small shop, big heart',
    body: 'Ownership actually listens and pay comes on time, every time. The shop can get hot in July and we could use a second dryer, but I have never worked somewhere that respects the crew more.',
    wouldRecommend: true,
    date: '2026-07-20',
    status: 'published',
    helpful: 8,
    response: {
      authorId: 'biz_steelcity',
      body: 'Thank you Denise. The second dryer is ordered and A/C for the print floor is on the summer list. We appreciate you.',
      date: '2026-07-21',
    },
  },
  // Riverside → Marcus (glowing) — makes him poachable, exactly the point
  {
    id: 'rev_3',
    authorId: 'biz_riverside',
    subjectId: 'emp_marcus',
    direction: 'business_to_employee',
    relationship: 'Paint Prep / Sander · Jun 2022 – Present',
    ratings: { reliability: 5, workQuality: 5, attitude: 5, communication: 4, teamwork: 5 },
    title: 'The best prep tech in the building',
    body: 'Marcus is first in and his booth is always clean. We have not had a single paint fault traced back to prep on his jobs this year. Any shop would be lucky to have him — honestly I am reviewing him this well knowing it puts him on the market.',
    wouldRecommend: true,
    date: '2026-06-30',
    status: 'verified',
    helpful: 21,
  },
  // Marcus → Riverside (the user's exact "no A/C" pushback example)
  {
    id: 'rev_4',
    authorId: 'emp_marcus',
    subjectId: 'biz_riverside',
    direction: 'employee_to_business',
    relationship: 'Paint Prep / Sander · Jun 2022 – Present',
    ratings: { management: 4, workEnvironment: 2, compensation: 3, culture: 4, growth: 3 },
    title: 'Great crew, tough conditions',
    body: 'The people are solid and management is fair. But the prep bay has no air conditioning and in the summer it is brutal in a paint suit. Pay is okay but has not kept up. Fix the environment and this is a 5-star shop.',
    wouldRecommend: true,
    date: '2026-07-05',
    status: 'published',
    helpful: 15,
    response: {
      authorId: 'biz_riverside',
      body: 'Fair feedback, Marcus. We have a spot-cooling system quoted for the prep bay and a wage review scheduled for Q4. Thank you for being straight with us.',
      date: '2026-07-07',
    },
  },
  // BrightPath → Tyler (critical) → DISPUTED → rebuttal → RESOLVED. Full flow.
  {
    id: 'rev_5',
    authorId: 'biz_brightpath',
    subjectId: 'emp_tyler',
    direction: 'business_to_employee',
    relationship: 'Remote Support Specialist · Jan 2026 – Jun 2026',
    ratings: { reliability: 2, workQuality: 3, attitude: 3, communication: 2, teamwork: 3 },
    title: 'Unreachable during scheduled hours',
    body: 'Tyler started strong but over his last two months we could not reach him during multiple scheduled shifts. Tickets sat untouched and stand-ups were missed. After repeated attempts to connect we ended the engagement.',
    wouldRecommend: false,
    date: '2026-06-22',
    status: 'resolved',
    helpful: 4,
    dispute: {
      reason: 'Incomplete context',
      detail:
        'I had a documented medical leave approved by my team lead for three of the weeks referenced. I acknowledge I fell behind afterward and should have communicated better, but "unreachable" leaves out an approved absence.',
      date: '2026-06-24',
      authorResponse: {
        authorId: 'biz_brightpath',
        body: 'Tyler is right that one approved leave period overlapped this window, and we have updated the review to reflect that. The reliability concerns after his return still stand, but we appreciate him raising it.',
        date: '2026-06-27',
      },
      resolution:
        'Both parties agreed the timeline included an approved medical leave. Review amended for accuracy; core feedback retained. Marked resolved by mutual acknowledgment.',
      resolvedDate: '2026-06-28',
    },
  },
  // Tyler → BrightPath (his side)
  {
    id: 'rev_6',
    authorId: 'emp_tyler',
    subjectId: 'biz_brightpath',
    direction: 'employee_to_business',
    relationship: 'Remote Support Specialist · Jan 2026 – Jun 2026',
    ratings: { management: 3, workEnvironment: 4, compensation: 3, culture: 3, growth: 2 },
    title: 'Good tools, little grace',
    body: 'The systems and training were genuinely good. Where it fell short for me was flexibility — when life got hard there was not much room for it. Fair place if everything in your life is going smoothly.',
    wouldRecommend: false,
    date: '2026-06-25',
    status: 'published',
    helpful: 6,
  },
  // Keystone → Aisha
  {
    id: 'rev_7',
    authorId: 'biz_keystone',
    subjectId: 'emp_aisha',
    direction: 'business_to_employee',
    relationship: 'Sign Fabricator · Aug 2023 – Present',
    ratings: { reliability: 5, workQuality: 5, attitude: 4, communication: 5, teamwork: 4 },
    title: 'Deadlines are safe with Aisha',
    body: 'Reads a print perfectly and installs clean at height. OSHA-minded and never a safety shortcut. A genuine professional.',
    wouldRecommend: true,
    date: '2026-05-14',
    status: 'verified',
    helpful: 10,
  },
  // Summit → Jordan
  {
    id: 'rev_8',
    authorId: 'biz_summit',
    subjectId: 'emp_jordan',
    direction: 'business_to_employee',
    relationship: 'Finish Carpenter · Sep 2024 – Present',
    ratings: { reliability: 5, workQuality: 5, attitude: 5, communication: 4, teamwork: 5 },
    title: 'Furniture-grade work, every job',
    body: 'Jordan treats a client’s kitchen like his own. Clean site, tight miters, and he catches design issues before they become change orders.',
    wouldRecommend: true,
    date: '2026-04-30',
    status: 'verified',
    helpful: 9,
  },
  // A fresh review awaiting the subject's response — shows that state
  {
    id: 'rev_9',
    authorId: 'biz_steelcity',
    subjectId: 'emp_aisha',
    direction: 'business_to_employee',
    relationship: 'Contract Sign Install · Jul 2026',
    ratings: { reliability: 5, workQuality: 5, attitude: 5, communication: 4, teamwork: 5 },
    title: 'Subcontracted a storefront install — flawless',
    body: 'Brought Aisha in for a channel-letter install downtown. On time, permit-ready, and the client called to compliment the crew. Would hire again in a heartbeat.',
    wouldRecommend: true,
    date: '2026-08-02',
    status: 'awaiting_response',
    helpful: 2,
  },
]

// ---------------------------------------------------------------------------
// Notifications for the demo "current user"
// ---------------------------------------------------------------------------

export const notifications: Notification[] = [
  {
    id: 'n1',
    icon: 'review',
    text: 'Aisha Nkemdirim can now respond to your review of her storefront install.',
    date: '2026-08-02',
    unread: true,
  },
  {
    id: 'n2',
    icon: 'view',
    text: 'Your business profile appeared in 14 candidate searches this week.',
    date: '2026-08-01',
    unread: true,
  },
  {
    id: 'n3',
    icon: 'endorse',
    text: 'Denise Okafor responded to your review — and left one of her own.',
    date: '2026-07-21',
    unread: false,
  },
  {
    id: 'n4',
    icon: 'resolve',
    text: 'A dispute on BrightPath Digital was resolved by mutual acknowledgment.',
    date: '2026-06-28',
    unread: false,
  },
]
