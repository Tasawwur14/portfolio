import type { SculptureId } from './archive';

export interface Skill {
  title: string;
  paragraphs: readonly string[];
  tools: readonly string[];
  /** Where it was used. The sculpture of this entry is also the picture, at /technology/<id>.jpg. */
  proof: SculptureId;
  alt: string;
}

/** The technologies Tasawwur works with. Facts come from the resume, commit history, work logs and test results. */
export const skills: readonly Skill[] = [
  {
    title: 'Websites and dashboards',
    paragraphs: [
      'I build the pages people use every day. At HYNT that means the public website and the admin portal the team runs the business from.',
      'In one August I rebuilt thirteen sections of that portal, with one shared set of cards, tables and dialogs.',
    ],
    tools: ['TypeScript', 'JavaScript', 'React', 'Next.js', 'Tailwind CSS', 'GSAP', 'Three.js'],
    proof: 'admin-platform',
    alt: 'Layered screens of a web portal drawn in particles',
  },
  {
    title: 'Mobile apps',
    paragraphs: [
      'I have worked on HYNT’s app for iPhone and Android: product inquiries, onboarding, and calls that ring like a normal phone call.',
      'When a library gets in the way, I go into the native code underneath. That is how I found why the app crashed at launch on Android.',
    ],
    tools: ['React Native', 'Swift', 'Kotlin', 'Java', 'Flutter', 'Firebase', 'CometChat'],
    proof: 'callkeep-patch',
    alt: 'A telephone handset with sound waves drawn in particles',
  },
  {
    title: 'Backends and databases',
    paragraphs: [
      'I build the systems behind the screen. The largest is HYNT’s messaging engine, still in development, which decides who should get a message, when, and when to stay quiet.',
      'I also added limits on sign-in codes, and ported a set of admin routes from Express to Fastify on a separate branch.',
    ],
    tools: ['Node.js', 'Fastify', 'Express', 'Python', 'Flask', 'MongoDB', 'PostgreSQL', 'MySQL', 'Redis', 'Supabase'],
    proof: 'messaging-engine',
    alt: 'A paper plane and the loop it has flown, drawn in particles',
  },
  {
    title: 'Testing and infrastructure',
    paragraphs: [
      'I like to know where a system bends before customers do. I built PulseTest, a tool that sends a simulated crowd to a backend and shows what slows down.',
      'One recorded test on a local copy sent 21,601 requests in eight minutes, and none failed.',
    ],
    tools: ['k6', 'Playwright', 'Docker', 'Prometheus', 'Grafana', 'Nginx', 'AWS', 'Azure', 'Git'],
    proof: 'pulsetest',
    alt: 'A ring of vertical bars drawn in particles',
  },
  {
    title: 'Machine learning and security',
    paragraphs: [
      'These were team projects at college. One model looks for glaucoma in photographs of the retina, and one app suggests which illnesses could explain a person’s symptoms.',
      'A third project sets a trap for flood attacks and studies how they behave. All three became papers.',
    ],
    tools: ['Python', 'VGG-16', 'Flask', 'Flutter', 'MongoDB', 'Kali Linux'],
    proof: 'glaucoma',
    alt: 'An eye drawn in particles',
  },
];
