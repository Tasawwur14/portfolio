import { site } from './site';

/** Words for the archive. Facts come from commit history, work logs and test results. */

export type SculptureId =
  | 'about'
  | 'messaging-engine'
  | 'pulsetest'
  | 'callkeep-patch'
  | 'admin-platform'
  | 'experience'
  | 'honeypot'
  | 'glaucoma'
  | 'sehat-sathi'
  | 'contact';

export interface StorySection {
  heading: string;
  paragraphs?: readonly string[];
  /** Numbered steps, in order. */
  steps?: readonly { label: string; detail: string }[];
  /** Short pairs, such as a problem and its answer. */
  notes?: readonly { label: string; detail: string }[];
}

export interface Entry {
  id: SculptureId;
  /** Two lines, the second set lighter. */
  title: readonly [string, string];
  date: string;
  tags: readonly string[];
  summary: string;
  story: readonly StorySection[];
  links?: readonly { label: string; href: string }[];
}

export const entries: readonly Entry[] = [
  {
    id: 'about',
    title: ['Tasawwur', 'Khan'],
    date: '2026',
    tags: ['Mobile', 'Web', 'Backend', 'Mumbai'],
    summary:
      'I’m a computer engineer from Mumbai. In July 2026 I joined HYNT, a platform where homeowners find designers, professionals and products for their homes.',
    story: [
      {
        heading: 'About me',
        paragraphs: [
          'I studied at Theem College of Engineering, and in July 2026 I joined HYNT as a frontend developer intern.',
          'The work kept crossing layers, so I followed it: native Android and iOS code, an admin portal, a Fastify backend, and the load tests that show where it bends.',
        ],
      },
      {
        heading: 'What I work with',
        notes: [
          { label: 'Interfaces', detail: 'TypeScript, React, Next.js, Tailwind CSS, GSAP, Three.js' },
          { label: 'Mobile apps', detail: 'React Native, Swift, Kotlin, Java, Flutter, Firebase' },
          { label: 'Backends', detail: 'Node.js, Fastify, Express, Python, Flask, MongoDB, PostgreSQL, MySQL, Redis' },
          { label: 'Testing and infrastructure', detail: 'k6, Playwright, Docker, Prometheus, Grafana, Nginx, AWS, Azure' },
        ],
      },
      {
        heading: 'Education and prizes',
        notes: [
          { label: '2022 to 2026', detail: 'B.E. in Computer Engineering, Theem College of Engineering' },
          { label: '1st place', detail: 'Internal Smart India Hackathon, 2024' },
          { label: '1st place', detail: 'Mini Project Exhibition' },
          { label: '2nd place', detail: 'Theem Hackathon, 2023' },
        ],
      },
    ],
  },
  {
    id: 'messaging-engine',
    title: ['Messaging', 'engine'],
    date: 'December 2026, in development',
    tags: ['Fastify', 'TypeScript', 'MongoDB', 'Next.js', 'React Native', 'Firebase'],
    summary: 'The system behind HYNT’s push notifications and in-app messages. It also knows when not to send one.',
    story: [
      {
        heading: 'The problem',
        paragraphs: [
          'HYNT’s marketing messages went through an outside service, separate from the product. The team wanted its own: messages that react to what someone just did, respect every opt-out, and can be redesigned without updating the app.',
        ],
      },
      {
        heading: 'How a message travels',
        steps: [
          { label: 'Someone writes it', detail: 'The marketing team designs a message, picks who should get it and sees a live preview.' },
          { label: 'Permission check', detail: 'The system confirms that this person may send it, and keeps a record.' },
          { label: 'Scheduled', detail: 'It waits for its time. Each copy has its own id, designed so nobody receives it twice.' },
          { label: 'Rules check', detail: 'Has this person opted out? Have they had enough messages this week? Is it night where they are?' },
          { label: 'Delivery', detail: 'Firebase carries it to iPhone, Android or the browser.' },
        ],
      },
      {
        heading: 'What I built',
        paragraphs: [
          'The backend module for audiences, campaigns, multi-step journeys, sending and analytics. The admin screens, with a message designer and preview. Push notifications and in-app messages in the app, and the same for the website.',
        ],
      },
      {
        heading: 'What made it hard',
        notes: [
          { label: 'Night is not one moment', detail: 'Quiet hours follow each device’s own time zone, fall back to India time if it is invalid, and hold the message until morning.' },
          { label: 'Signed out is not the same as new', detail: 'Each device remembers whether it ever belonged to an account, so the two are treated differently.' },
          { label: 'New designs, old apps', detail: 'Each app says what it can draw. Anything it cannot show is held back, and the reason is recorded.' },
        ],
      },
      { heading: 'Where it stands', paragraphs: ['Still in active development, so there are no delivery numbers here yet.'] },
    ],
  },
  {
    id: 'pulsetest',
    title: ['Pulse', 'Test'],
    date: 'October 2026',
    tags: ['k6', 'Fastify', 'React', 'Docker', 'Prometheus', 'Grafana'],
    summary:
      'A tool that shows how HYNT’s backend copes when a crowd arrives. This sculpture is a real test: each bar is ten seconds, and its height is the number of people.',
    story: [
      {
        heading: 'The problem',
        paragraphs: [
          'Load tests began as one script for each feature. With more than two hundred to cover that does not scale, and a careless test could delete data or send thousands of paid text messages.',
        ],
      },
      {
        heading: 'One recorded test',
        notes: [
          { label: '21,601', detail: 'requests sent in eight minutes' },
          { label: '0', detail: 'failed requests' },
          { label: '100', detail: 'simulated people at the busiest moment' },
        ],
        paragraphs: ['Run on 20 October 2026 against a copy of the backend on a local machine, not the one customers use.'],
      },
      {
        heading: 'What I built',
        paragraphs: [
          'A single runner with a checked list of 210 endpoints, a dashboard with live progress and side-by-side comparison, and a report that sets response times next to processor and memory use.',
        ],
      },
      {
        heading: 'What made it hard',
        notes: [
          { label: 'A crowd without the phone bill', detail: 'Every login code is a paid text message. During a test it is replaced by a pause of the same length.' },
          { label: 'Hard to misuse', detail: 'Every endpoint is labelled as safe or not. The dangerous ones are off by default.' },
        ],
      },
    ],
  },
  {
    id: 'callkeep-patch',
    title: ['The call that', 'crashed Android'],
    date: 'October 2026',
    tags: ['React Native', 'Java', 'Kotlin', 'Swift', 'CometChat'],
    summary: 'After a React Native upgrade, the app crashed as soon as it opened. The cause was two methods sharing a name.',
    story: [
      {
        heading: 'The problem',
        paragraphs: [
          'Calls in HYNT’s app ring like a normal phone call, using an open-source library called react-native-callkeep. When React Native’s new architecture was switched on, Android crashed at launch. The error named the library but gave no reason.',
        ],
      },
      {
        heading: 'Where it broke',
        steps: [
          { label: 'The app opens', detail: 'It loads the calling library straight away, before anyone has made a call.' },
          { label: 'React Native looks it up', detail: 'The new architecture finds each native method by its name alone.' },
          { label: 'Two share a name', detail: 'The old architecture allowed that. The new one stops the app.' },
          { label: 'The patch', detail: 'One version of each stays visible. The duplicates only passed the call along, so nothing is lost.' },
        ],
      },
      {
        heading: 'What I did',
        paragraphs: [
          'Traced the crash to duplicate method names in the library’s Java code and removed them without changing how calls behave. The fix is a small patch applied on install, so nobody has to maintain a copy of the library.',
        ],
      },
      { heading: 'Where it stands', paragraphs: ['Written for the earlier version of the app. The current app was rebuilt and no longer uses this library.'] },
    ],
  },
  {
    id: 'admin-platform',
    title: ['Admin', 'platform'],
    date: 'August to October 2026',
    tags: ['Next.js', 'React', 'Radix UI', 'Express', 'Fastify', 'Playwright'],
    summary: 'Thirteen sections of HYNT’s internal portal rebuilt in one August, then a map of what each screen depends on.',
    story: [
      {
        heading: 'The problem',
        paragraphs: [
          'HYNT’s team runs the business from this portal: products, subscriptions, ads, leads and more. Its sections were built at different times and behaved differently, and nobody had a reliable list of which parts of the backend it used.',
        ],
      },
      {
        heading: 'How the map was made',
        steps: [
          { label: 'Read the code', detail: 'Scripts list every backend call written in the portal’s source.' },
          { label: 'Use the portal', detail: 'An automated browser clicks through the real screens and records every call that happens.' },
          { label: 'Compare the two', detail: 'What is used, what is written but never seen, and what nobody calls.' },
        ],
      },
      {
        heading: 'The result',
        notes: [
          { label: '13', detail: 'sections rebuilt with one shared set of cards, tables and dialogs' },
          { label: '167', detail: 'endpoints recorded in real use' },
          { label: '164', detail: 'worked, and three returned errors to fix' },
        ],
      },
      {
        heading: 'Where it stands',
        paragraphs: ['The portal rebuild is finished. I also ported a set of backend routes from Express to Fastify, which is still on its own branch.'],
      },
    ],
  },
  {
    id: 'experience',
    title: ['Six months', 'at HYNT'],
    date: 'July to December 2026',
    tags: ['Website', 'Admin', 'App', 'Backend'],
    summary: 'Frontend developer intern, on site in Mumbai. Six rings, one for each month.',
    story: [
      {
        heading: 'Month by month',
        notes: [
          { label: 'July', detail: 'Got the mobile app building cleanly on Android and iOS, and redesigned the admin dashboard.' },
          { label: 'August', detail: 'Rebuilt thirteen sections of the admin portal. Reworked the business, project and product pages on the web app.' },
          { label: 'September', detail: 'Built product inquiries in the app, from a homeowner’s question to the seller’s reply, and new onboarding steps.' },
          { label: 'October', detail: 'Moved into the backend: limits on sign-in codes, a load-testing tool, an audit of the admin API, and the Android calling fix.' },
          { label: 'November', detail: 'Built a studio for email campaigns, with templates, recipient lists and permissions.' },
          { label: 'December', detail: 'Expert, product and onboarding pages for the new website, then the messaging engine.' },
        ],
      },
    ],
  },
  {
    id: 'honeypot',
    title: ['A trap for', 'attackers'],
    date: 'IJRASET, March 2026',
    tags: ['Python', 'Flask', 'Docker', 'MongoDB', 'Kali Linux'],
    summary:
      'A honeypot is a fake target. This one draws flood attacks away from the real service, records how they behave and shows them on a dashboard.',
    story: [
      {
        heading: 'The paper',
        paragraphs: [
          'Fortifying Cyber Defense: Honeypot-Driven Strategies for DDoS Detection and Prevention. A college team project, published in IJRASET in March 2026.',
        ],
      },
    ],
    links: [{ label: 'Read the paper', href: 'https://doi.org/10.22214/ijraset.2026.78511' }],
  },
  {
    id: 'glaucoma',
    title: ['Reading', 'eye scans'],
    date: 'THEEM-2025 conference',
    tags: ['Python', 'VGG-16', 'Flutter'],
    summary: 'Glaucoma damages sight before people notice it. Our team of four trained a model on 510 retina photographs.',
    story: [
      {
        heading: 'The paper',
        paragraphs: [
          'Deep Learning Based Glaucoma Detection, presented at the THEEM-2025 conference. The screening runs from a phone app built in Flutter.',
        ],
      },
    ],
  },
  {
    id: 'sehat-sathi',
    title: ['Sehat-', 'Sathi'],
    date: 'THEEM-2025 conference',
    tags: ['Flutter', 'Flask', 'MongoDB'],
    summary: 'A mobile app, built by a team of four, that takes a person’s symptoms and suggests which illnesses could explain them.',
    story: [
      {
        heading: 'The paper',
        paragraphs: ['Sehat-Sathi: AI Powered Healthcare Application, presented at the THEEM-2025 conference.'],
      },
    ],
  },
  {
    id: 'contact',
    title: ['Write', 'to me'],
    date: 'Mumbai, India',
    tags: ['Email', 'GitHub', 'LinkedIn'],
    summary: 'I’m happy to talk about software, a role, or anything you saw here.',
    story: [
      {
        heading: 'Contact',
        paragraphs: [`Email is the quickest way to reach me: ${site.email}`],
      },
      {
        heading: 'Public code',
        notes: [
          { label: 'Nanshuff', detail: 'An online shop with a cart, Razorpay payments and image uploads. Express and SQL.' },
          { label: 'Redis pub/sub manager', detail: 'A small study of passing messages between servers.' },
          { label: 'Course selling app', detail: 'A backend for selling and buying courses.' },
        ],
      },
    ],
    links: [
      { label: 'Send an email', href: `mailto:${site.email}` },
      { label: 'GitHub', href: site.github },
      { label: 'LinkedIn', href: site.linkedin },
    ],
  },
];
