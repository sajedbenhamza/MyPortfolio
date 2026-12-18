// Describes how the admin panel shows each part of src/content.json.
// Anything not listed here still appears, with a label made from its key.

export const SECTIONS = {
  site: 'General',
  theme: 'Colours',
  nav: 'Menu',
  hero: 'Intro',
  about: 'About',
  skills: 'Skills',
  projects: 'Projects',
  experience: 'Experience',
  credentials: 'Credentials',
  contact: 'Contact',
  footer: 'Footer',
}

export const SECTION_HELP = {
  site: 'The browser tab title, the name in the top-left corner and the status badge.',
  theme: 'The three colours the whole site is built from.',
  nav: 'The links in the top menu and which section each one scrolls to.',
  hero: 'The big name and introduction at the top of the page.',
  about: 'The "Who am I?" section, your portrait and your focus areas.',
  skills: 'The numbered list of tools and technologies.',
  projects: 'Your project cards. They are numbered automatically in this order.',
  experience: 'The timeline of jobs, internships and training.',
  credentials: 'Your degree, courses, languages and certificates.',
  contact: 'The contact heading, links and the form. Messages people send arrive in your email once the access key is filled in.',
  footer: 'The bottom of the page.',
}

// Labels by key, used anywhere the key appears.
const KEY_LABELS = {
  pageTitle: 'Browser tab title',
  brandName: 'Name in the top-left corner',
  brandSubtitle: 'Line under the name',
  statusText: 'Status badge text',
  showStatus: 'Show the status badge',
  ink: 'Text and borders',
  paper: 'Background',
  accent: 'Accent (highlights)',
  nameLines: 'Big name (one row each)',
  role: 'Role',
  focus: 'Focus line',
  intro: 'Introduction',
  bottomLine: 'Bottom strip',
  visible: 'Show this section on the site',
  portrait: 'Portrait photo',
  portraitAlt: 'Portrait description (read aloud by screen readers)',
  portraitBlackAndWhite: 'Show the portrait in black and white',
  portraitWords: 'Words beside the portrait',
  focusAreas: 'Focus areas',
  stack: 'Tech tags',
  github: 'GitHub link',
  demo: 'Live demo link',
  style: 'Card colour',
  image: 'Image',
  details: 'Details',
  mainInstitution: 'Highlighted institution',
  mainDegree: 'Highlighted degree',
  href: 'Link (https://… or mailto:…)',
  form: 'Contact form',
  note: 'Closing line',
  target: 'Scrolls to',
  accessKey: 'Web3Forms access key (free at web3forms.com, messages go to the email you sign up with)',
  emailSubject: 'Subject of the emails you receive',
  sendingText: 'Button text while sending',
  successMessage: 'Message shown after sending',
  errorMessage: 'Message shown if sending fails',
}

// Labels that depend on where the key is.
const PATH_LABELS = {
  'nav.items': 'Menu links',
  'skills.items': 'Skills',
  'projects.items': 'Projects',
  'experience.items': 'Entries',
  'credentials.items': 'Credentials',
  'contact.links': 'Contact links',
  'footer.links': 'Footer links',
}

const SECTION_TARGETS = [
  { value: 'work', label: 'Top of the page' },
  { value: 'about', label: 'About' },
  { value: 'skills', label: 'Skills' },
  { value: 'projects', label: 'Projects' },
  { value: 'experience', label: 'Experience' },
  { value: 'credentials', label: 'Credentials' },
  { value: 'contact', label: 'Contact' },
]

// How to edit a value, by path pattern (* matches any key or list position).
const HINTS = {
  'theme.*': { type: 'color' },
  'about.portrait': { type: 'image' },
  'projects.items.*.image': { type: 'image' },
  'projects.items.*.style': {
    type: 'select',
    options: [
      { value: 'featured', label: 'Accent colour' },
      { value: 'alt', label: 'Beige' },
      { value: 'compact', label: 'Light' },
    ],
  },
  'nav.items.*.target': { type: 'select', options: SECTION_TARGETS },
  'hero.intro': { type: 'textarea' },
  'about.text': { type: 'textarea' },
  'projects.items.*.description': { type: 'textarea' },
  'experience.items.*.details': { type: 'textarea' },
}

// What a new entry looks like when you press "Add".
const TEMPLATES = {
  'nav.items': { label: 'NEW LINK', target: 'about' },
  'projects.items': {
    title: 'NEW PROJECT',
    category: '',
    description: '',
    stack: [],
    github: '',
    demo: '',
    style: 'compact',
    image: '',
  },
  'experience.items': { year: '', role: '', details: '' },
  'credentials.items': { label: '', value: '' },
  'contact.links': { label: '', href: 'https://' },
  'footer.links': { label: '', href: 'https://' },
}

const pattern = (path) => path.map((key) => (typeof key === 'number' ? '*' : key)).join('.')

function matches(path, rule) {
  const parts = rule.split('.')
  if (parts.length !== path.length) return false
  return parts.every((part, index) => part === '*' || part === String(path[index]))
}

export function hintFor(path) {
  const rule = Object.keys(HINTS).find((key) => matches(path, key))
  return rule ? HINTS[rule] : {}
}

export function humanize(key) {
  return String(key)
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/^./, (ch) => ch.toUpperCase())
}

export function labelFor(path) {
  const key = path[path.length - 1]
  return PATH_LABELS[pattern(path)] || KEY_LABELS[key] || humanize(key)
}

function blank(value) {
  if (Array.isArray(value)) return []
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, blank(inner)]))
  }
  if (typeof value === 'number') return 0
  if (typeof value === 'boolean') return value
  return ''
}

export function newItemFor(path, list) {
  const template = TEMPLATES[pattern(path)]
  if (template) return structuredClone(template)
  return list.length ? blank(list[0]) : ''
}

export function itemTitle(item, index) {
  if (item && typeof item === 'object') {
    const name = item.title || item.label || item.role || item.name
    return name ? `${String(index + 1).padStart(2, '0')} — ${name}` : `Entry ${index + 1}`
  }
  return `Entry ${index + 1}`
}

export function setIn(target, path, value) {
  if (!path.length) return value
  const [head, ...rest] = path
  const copy = Array.isArray(target) ? [...target] : { ...target }
  copy[head] = setIn(target[head], rest, value)
  return copy
}
