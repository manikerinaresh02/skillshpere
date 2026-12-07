// Canonical skill names, shared by the market-data Edge Function and the web app.
// This file must not import anything: Deno needs explicit file extensions and
// Vite does not, so a dependency-free module is the one both can load.

// Lower-case canonical name -> how it is shown.
export const SKILL_LABELS: Record<string, string> = {
  'javascript': 'JavaScript',
  'typescript': 'TypeScript',
  'python': 'Python',
  'java': 'Java',
  'go': 'Go',
  'rust': 'Rust',
  'c': 'C',
  'c++': 'C++',
  'c#': 'C#',
  'php': 'PHP',
  'ruby': 'Ruby',
  'kotlin': 'Kotlin',
  'swift': 'Swift',
  'react': 'React',
  'next.js': 'Next.js',
  'vue': 'Vue',
  'angular': 'Angular',
  'html': 'HTML',
  'css': 'CSS',
  'node.js': 'Node.js',
  'express': 'Express',
  'graphql': 'GraphQL',
  'sql': 'SQL',
  'postgresql': 'PostgreSQL',
  'mongodb': 'MongoDB',
  'aws': 'AWS',
  'azure': 'Azure',
  'gcp': 'Google Cloud',
  'docker': 'Docker',
  'kubernetes': 'Kubernetes',
  'terraform': 'Terraform',
  'devops': 'DevOps',
  'linux': 'Linux',
  'git': 'Git',
  'machine learning': 'Machine Learning',
  'deep learning': 'Deep Learning',
  'pytorch': 'PyTorch',
  'pandas': 'pandas',
  'data science': 'Data Science',
  'system design': 'System Design',
  'computer science': 'Computer Science',
  'algorithms': 'Algorithms',
  'data structures': 'Data Structures',
};

const ALIASES: Record<string, string> = {
  'js': 'javascript',
  'es6': 'javascript',
  'ecmascript': 'javascript',
  'ts': 'typescript',
  'py': 'python',
  'python3': 'python',
  'golang': 'go',
  'react.js': 'react',
  'reactjs': 'react',
  'react js': 'react',
  'nextjs': 'next.js',
  'next': 'next.js',
  'vue.js': 'vue',
  'vuejs': 'vue',
  'angularjs': 'angular',
  'node': 'node.js',
  'nodejs': 'node.js',
  'node js': 'node.js',
  'express.js': 'express',
  'expressjs': 'express',
  'postgres': 'postgresql',
  'psql': 'postgresql',
  'mongo': 'mongodb',
  'amazon web services': 'aws',
  'microsoft azure': 'azure',
  'google cloud': 'gcp',
  'google cloud platform': 'gcp',
  'k8s': 'kubernetes',
  'ml': 'machine learning',
  'ai': 'machine learning',
  'dl': 'deep learning',
  'csharp': 'c#',
  'cpp': 'c++',
  'html5': 'html',
  'css3': 'css',
  'dsa': 'data structures',
};

// "React.js", " reactjs " and "REACT" all become "react". Unknown skills are
// kept, lower-cased and with collapsed whitespace.
export const normalizeSkill = (raw: string): string => {
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  return ALIASES[cleaned] ?? cleaned;
};

export const skillLabel = (skill: string): string => {
  const canonical = normalizeSkill(skill);
  if (SKILL_LABELS[canonical]) return SKILL_LABELS[canonical];
  return canonical.replace(/\b\w/g, letter => letter.toUpperCase());
};

// Normalised, de-duplicated, empty entries dropped, order kept.
export const normalizeSkills = (raw: readonly string[]): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const entry of raw) {
    const skill = normalizeSkill(entry);
    if (!skill || seen.has(skill)) continue;
    seen.add(skill);
    result.push(skill);
  }
  return result;
};

// Skills employers commonly ask for together. Used to suggest what to learn next.
export const RELATED_SKILLS: Record<string, string[]> = {
  'javascript': ['typescript', 'react', 'node.js', 'html', 'css'],
  'typescript': ['javascript', 'react', 'node.js', 'angular'],
  'react': ['typescript', 'next.js', 'javascript', 'graphql', 'node.js'],
  'next.js': ['react', 'typescript', 'node.js'],
  'vue': ['javascript', 'typescript'],
  'angular': ['typescript', 'javascript'],
  'html': ['css', 'javascript'],
  'css': ['html', 'javascript'],
  'node.js': ['typescript', 'express', 'sql', 'mongodb', 'docker'],
  'express': ['node.js', 'mongodb', 'sql'],
  'graphql': ['node.js', 'react', 'typescript'],
  'python': ['sql', 'machine learning', 'pandas', 'docker', 'aws'],
  'java': ['sql', 'docker', 'kubernetes', 'aws'],
  'go': ['docker', 'kubernetes', 'aws'],
  'rust': ['linux', 'go'],
  'sql': ['postgresql', 'python'],
  'postgresql': ['sql', 'python'],
  'mongodb': ['node.js', 'express'],
  'aws': ['docker', 'terraform', 'kubernetes', 'linux'],
  'docker': ['kubernetes', 'linux', 'aws'],
  'kubernetes': ['docker', 'terraform', 'aws', 'linux'],
  'terraform': ['aws', 'kubernetes'],
  'devops': ['docker', 'kubernetes', 'terraform', 'linux'],
  'linux': ['docker', 'git'],
  'machine learning': ['python', 'deep learning', 'pandas', 'sql'],
  'deep learning': ['pytorch', 'python', 'machine learning'],
  'pytorch': ['deep learning', 'python'],
  'pandas': ['python', 'sql', 'machine learning'],
  'data science': ['python', 'sql', 'machine learning', 'pandas'],
};

// Skills whose job market is tracked for everyone, whatever they follow.
export const DEFAULT_MARKET_SKILLS = [
  'javascript', 'python', 'java', 'typescript', 'react', 'node.js',
  'sql', 'aws', 'docker', 'kubernetes', 'machine learning', 'go',
];

// Countries the Adzuna API covers, with the currency its salaries use.
export const MARKET_COUNTRIES: Record<string, { name: string; currency: string }> = {
  us: { name: 'United States', currency: 'USD' },
  gb: { name: 'United Kingdom', currency: 'GBP' },
  in: { name: 'India', currency: 'INR' },
  ca: { name: 'Canada', currency: 'CAD' },
  au: { name: 'Australia', currency: 'AUD' },
  de: { name: 'Germany', currency: 'EUR' },
  fr: { name: 'France', currency: 'EUR' },
  nl: { name: 'Netherlands', currency: 'EUR' },
  es: { name: 'Spain', currency: 'EUR' },
  it: { name: 'Italy', currency: 'EUR' },
  at: { name: 'Austria', currency: 'EUR' },
  be: { name: 'Belgium', currency: 'EUR' },
  pl: { name: 'Poland', currency: 'PLN' },
  ch: { name: 'Switzerland', currency: 'CHF' },
  sg: { name: 'Singapore', currency: 'SGD' },
  nz: { name: 'New Zealand', currency: 'NZD' },
  za: { name: 'South Africa', currency: 'ZAR' },
  br: { name: 'Brazil', currency: 'BRL' },
  mx: { name: 'Mexico', currency: 'MXN' },
};

export const DEFAULT_MARKET_COUNTRY = 'us';
