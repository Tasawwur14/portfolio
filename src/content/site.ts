export const site = {
  name: 'Tasawwur Khan',
  role: 'Software Engineer',
  city: 'Mumbai',
  description:
    'Tasawwur Khan is a software engineer in Mumbai building mobile apps, web platforms and the backend systems behind them.',
  email: 'tasawwurkhan14@gmail.com',
  github: 'https://github.com/Tasawwur14',
  linkedin: 'https://www.linkedin.com/in/tasawwur-khan/',
} as const;

/** Typed out on the opening screen. */
export const introText =
  'I’m Tasawwur Khan, a software engineer in Mumbai.\nI build the app in your hand, and the system behind it.';

/** Decorative stacks on both edges of the screen. Each entry is one group of lines. */
export const edgeLabels: readonly (readonly string[])[] = [
  ['IOS', 'ANDROID', 'WEB', 'API'],
  ['SOFTWARE', 'ENGINEER'],
  ['TS', 'JS', 'PY', 'SQL'],
  ['HYNT'],
  ['MUMBAI', 'INDIA'],
];

export const navigationMethods = {
  camera: {
    index: '01',
    title: ['Navigation with facial', 'recognition'],
    note: 'Camera required · processed on your device',
  },
  classic: {
    index: '02',
    title: ['Classic navigation', 'with buttons and controls'],
    note: 'Explore freely with your mouse or touch',
  },
} as const;
