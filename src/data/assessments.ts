// Built-in skill assessments. Every question is multiple choice with one correct
// option (`answer` is its index in `options`).

export interface AssessmentQuestion {
  id: string;
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

export interface Assessment {
  id: string;
  skill: string; // canonical skill name (see src/lib/skills.ts)
  title: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  timeLimitMinutes: number;
  passingScore: number;
  questions: AssessmentQuestion[];
}

const q = (id: string, question: string, options: string[], answer: number, explanation: string): AssessmentQuestion =>
  ({ id, question, options, answer, explanation });

export const ASSESSMENTS: Assessment[] = [
  {
    id: 'react',
    skill: 'react',
    title: 'React',
    difficulty: 'intermediate',
    timeLimitMinutes: 10,
    passingScore: 70,
    questions: [
      q('react-1', 'What does useState return?', [
        'Only the current state value',
        'The current state value and a function to update it',
        'A ref object whose .current holds the state',
        'A promise that resolves to the state',
      ], 1, 'useState returns a pair: the current value and a setter that schedules a re-render with the new value.'),
      q('react-2', 'Why do items rendered from a list need a key prop?', [
        'So React can match items between renders and update only what changed',
        'Keys are required by the HTML specification',
        'To control the order in which items are styled',
        'So the list is sorted automatically',
      ], 0, 'Keys give each item a stable identity, letting React reorder, add and remove items correctly and efficiently.'),
      q('react-3', 'When does useEffect(fn, []) run?', [
        'Before every render',
        'After every render',
        'After the first render only, with its cleanup when the component unmounts',
        'Only when the component throws an error',
      ], 2, 'An empty dependency array means the effect has nothing to re-run for, so it runs once after mounting.'),
      q('react-4', 'What is the safest way to increment a counter based on its previous value?', [
        'count++',
        'setCount(count++)',
        'this.state.count += 1',
        'setCount(c => c + 1)',
      ], 3, 'The updater form always receives the latest state, even when several updates are batched together.'),
      q('react-5', 'What does React.memo do?', [
        'Caches API responses between renders',
        'Skips re-rendering a component when its props have not changed',
        'Saves component state to localStorage',
        'Memoizes a value computed inside a component',
      ], 1, 'React.memo wraps a component and re-renders it only when its props change (by shallow comparison). useMemo memoizes values.'),
      q('react-6', 'How does a parent component usually pass data to a child?', [
        'Through props',
        'By editing the child\'s DOM node',
        'With useEffect in the child',
        'Through global variables only',
      ], 0, 'Data flows down through props; children report back through callback props.'),
    ],
  },
  {
    id: 'javascript',
    skill: 'javascript',
    title: 'JavaScript Fundamentals',
    difficulty: 'beginner',
    timeLimitMinutes: 10,
    passingScore: 70,
    questions: [
      q('js-1', 'What is the difference between let and var?', [
        'There is no difference',
        'let is block-scoped, var is function-scoped',
        'var is block-scoped, let is function-scoped',
        'let can only hold numbers',
      ], 1, 'let (and const) are scoped to the nearest block; var is scoped to the whole function.'),
      q('js-2', 'What does typeof null return?', ['"null"', '"undefined"', '"object"', '"number"'], 2,
        'A long-standing quirk of the language: typeof null is "object".'),
      q('js-3', 'What is the result of 0.1 + 0.2 === 0.3?', ['true', 'false', 'TypeError', 'undefined'], 1,
        'Floating-point numbers cannot represent 0.1 and 0.2 exactly; the sum is 0.30000000000000004.'),
      q('js-4', 'How does === differ from ==?', [
        'It compares without converting types',
        'It compares object references only',
        'It assigns a value',
        'They are identical',
      ], 0, '=== is strict equality: values of different types are never equal. == converts types first.'),
      q('js-5', 'What does [1, 2, 3].map(n => n * 2) return?', ['[1, 2, 3]', '12', '[2, 4, 6]', 'undefined'], 2,
        'map returns a new array with the callback applied to every element.'),
      q('js-6', 'What does await do inside an async function?', [
        'Blocks the whole browser until the promise settles',
        'Pauses that function until the promise settles, then gives its value',
        'Starts a new thread',
        'Converts the value to a string',
      ], 1, 'await suspends only the async function; the event loop keeps running other work meanwhile.'),
    ],
  },
  {
    id: 'typescript',
    skill: 'typescript',
    title: 'TypeScript',
    difficulty: 'intermediate',
    timeLimitMinutes: 10,
    passingScore: 70,
    questions: [
      q('ts-1', 'What type does TypeScript infer for const greeting = "hi"?', ['string', 'any', 'the literal type "hi"', 'String'], 2,
        'A const can never change, so TypeScript infers the narrowest type: the literal "hi".'),
      q('ts-2', 'What must you do before using a value of type unknown as a string?', [
        'Nothing; unknown behaves like any',
        'Narrow it, for example with typeof value === "string"',
        'Give it a default value',
        'Import it from another module',
      ], 1, 'unknown is the type-safe counterpart of any: you must narrow it before using it.'),
      q('ts-3', 'What is Partial<User>?', [
        'User with every property optional',
        'User with only its first property',
        'User with every property required',
        'A read-only User',
      ], 0, 'Partial<T> maps over T and makes each property optional.'),
      q('ts-4', 'Which declarations merge when you declare the same name twice?', ['type aliases', 'interfaces', 'both', 'neither'], 1,
        'Interfaces support declaration merging; declaring a type alias twice is an error.'),
      q('ts-5', 'What does keyof { a: number; b: string } produce?', ['number | string', '"a" | "b"', 'string', '["a", "b"]'], 1,
        'keyof gives the union of the property names.'),
      q('ts-6', 'Inside function greet(name?: string), what is the type of name?', ['string', 'string | null', 'any', 'string | undefined'], 3,
        'An optional parameter may be omitted, so its type includes undefined.'),
    ],
  },
  {
    id: 'python',
    skill: 'python',
    title: 'Python',
    difficulty: 'beginner',
    timeLimitMinutes: 10,
    passingScore: 70,
    questions: [
      q('py-1', 'What is len([1, [2, 3], 4])?', ['4', '3', '2', 'It raises an error'], 1,
        'The nested list counts as a single element, so the outer list has three.'),
      q('py-2', 'Which of these built-in types is immutable?', ['list', 'dict', 'set', 'tuple'], 3,
        'Tuples cannot be changed after they are created; lists, dicts and sets can.'),
      q('py-3', 'What does [x * 2 for x in range(3)] produce?', ['[2, 4, 6]', '[0, 1, 2]', '[0, 2, 4]', '(0, 2, 4)'], 2,
        'range(3) yields 0, 1 and 2, and each is doubled.'),
      q('py-4', 'Which opens a file so that it is closed automatically?', [
        "with open('notes.txt') as f:",
        "open('notes.txt').close()",
        "using open('notes.txt') as f:",
        "f = open('notes.txt'); del f",
      ], 0, 'A with block uses the file as a context manager and closes it even if an exception is raised.'),
      q('py-5', 'What does *args collect in def f(*args)?', [
        'Keyword arguments, as a dict',
        'Only the first argument',
        'Extra positional arguments, as a tuple',
        'Nothing; it is a syntax error',
      ], 2, '*args gathers extra positional arguments into a tuple; **kwargs gathers keyword arguments into a dict.'),
      q('py-6', "What does {'a': 1}.get('k', 0) return?", ['0', 'None', 'It raises KeyError', "'k'"], 0,
        'get returns the default (here 0) when the key is missing, instead of raising KeyError.'),
    ],
  },
  {
    id: 'sql',
    skill: 'sql',
    title: 'SQL',
    difficulty: 'beginner',
    timeLimitMinutes: 10,
    passingScore: 70,
    questions: [
      q('sql-1', 'Which clause filters groups after aggregation?', ['WHERE', 'HAVING', 'ORDER BY', 'LIMIT'], 1,
        'WHERE filters rows before grouping; HAVING filters the groups produced by GROUP BY.'),
      q('sql-2', 'What does an INNER JOIN return?', [
        'All rows from the left table',
        'All rows from both tables',
        'Only rows that have a match in both tables',
        'Only rows that have no match',
      ], 2, 'An inner join keeps only the row pairs that satisfy the join condition.'),
      q('sql-3', 'How does COUNT(email) differ from COUNT(*)?', [
        'COUNT(email) skips rows where email is NULL',
        'There is no difference',
        'COUNT(*) skips NULL rows',
        'COUNT(email) counts distinct emails',
      ], 0, 'COUNT(column) counts non-NULL values; COUNT(*) counts rows.'),
      q('sql-4', 'Which condition finds rows with no email?', ["email = ''", 'email = NULL', 'email IS NULL', 'email == NULL'], 2,
        'NULL is never equal to anything, even NULL, so you must use IS NULL.'),
      q('sql-5', 'Which part of a SELECT query is evaluated first?', ['SELECT', 'ORDER BY', 'LIMIT', 'FROM'], 3,
        'Logically, FROM (and joins) come first, then WHERE, GROUP BY, HAVING, SELECT, ORDER BY and LIMIT.'),
      q('sql-6', 'What does a PRIMARY KEY guarantee?', [
        'Values that are unique and not NULL',
        'Faster inserts',
        'That values may repeat',
        'That the table is stored sorted',
      ], 0, 'A primary key uniquely identifies each row, so its values are unique and never NULL.'),
    ],
  },
  {
    id: 'docker',
    skill: 'docker',
    title: 'Docker',
    difficulty: 'beginner',
    timeLimitMinutes: 10,
    passingScore: 70,
    questions: [
      q('docker-1', 'How is a container related to an image?', [
        'They are the same thing',
        'An image is a running instance of a container',
        'A container is a running instance of an image',
        'A container is a compressed image file',
      ], 2, 'An image is a read-only template; a container is a running (or stopped) instance of it.'),
      q('docker-2', 'Which file describes how to build an image?', ['docker.yml', 'Dockerfile', 'package.json', 'image.lock'], 1,
        'A Dockerfile lists the instructions (FROM, RUN, COPY, ...) used to build an image.'),
      q('docker-3', 'What does docker run -p 8080:80 nginx do?', [
        'Maps port 8080 on the host to port 80 in the container',
        'Maps port 8080 in the container to port 80 on the host',
        'Starts 80 copies of nginx',
        'Limits nginx to 8080 MB of memory',
      ], 0, 'The -p option is host:container.'),
      q('docker-4', 'How do you keep data after a container is removed?', [
        'Use a bigger base image',
        'Restart the container',
        'COPY the data into the image',
        'Store it in a volume',
      ], 3, 'Volumes live outside the container\'s writable layer, so they survive removal.'),
      q('docker-5', 'Why put rarely changing steps (like installing dependencies) early in a Dockerfile?', [
        'Docker requires that order',
        'So cached layers can be reused and builds are faster',
        'To make the image smaller',
        'So the container starts faster',
      ], 1, 'Each instruction is a cached layer; a change invalidates that layer and all after it.'),
      q('docker-6', 'What is Docker Compose for?', [
        'Defining and running multi-container applications',
        'Compressing images',
        'Writing Dockerfiles automatically',
        'Monitoring CPU usage',
      ], 0, 'Compose describes several services, their networks and volumes in one YAML file.'),
    ],
  },
  {
    id: 'git',
    skill: 'git',
    title: 'Git',
    difficulty: 'beginner',
    timeLimitMinutes: 10,
    passingScore: 70,
    questions: [
      q('git-1', 'What does git commit record?', [
        'A snapshot of the staged changes in your local repository',
        'Your changes on the remote server',
        'Every file on your computer',
        'Only the commit message',
      ], 0, 'A commit stores the staged snapshot locally; git push sends commits to a remote.'),
      q('git-2', 'Which command creates a branch called feature and switches to it?', [
        'git branch --go feature',
        'git new feature',
        'git switch -c feature',
        'git merge feature',
      ], 2, 'git switch -c (or git checkout -b) creates the branch and switches to it.'),
      q('git-3', 'What is git pull, roughly?', [
        'git push in reverse order',
        'git fetch followed by a merge (or rebase)',
        'git clone of a single file',
        'git commit followed by git push',
      ], 1, 'pull fetches the remote branch, then integrates it into your current branch.'),
      q('git-4', 'How do you discard uncommitted changes to a tracked file?', [
        'git delete notes.txt',
        'git commit --undo',
        'git push --force',
        'git restore notes.txt',
      ], 3, 'git restore puts the file back to its last committed (or staged) state.'),
      q('git-5', 'What does a .gitignore file do?', [
        'Deletes the files listed in it',
        'Lists untracked files that Git should ignore',
        'Hides commits from the log',
        'Encrypts the listed files',
      ], 1, 'Files matching .gitignore patterns are not offered for staging (unless already tracked).'),
      q('git-6', 'How does rebase differ from merge?', [
        'Rebase replays your commits on top of another branch, rewriting them',
        'Rebase deletes the other branch',
        'Merge rewrites history; rebase never does',
        'There is no difference',
      ], 0, 'Rebase creates new commits for a linear history; merge keeps history and adds a merge commit.'),
    ],
  },
  {
    id: 'nodejs',
    skill: 'node.js',
    title: 'Node.js',
    difficulty: 'intermediate',
    timeLimitMinutes: 10,
    passingScore: 70,
    questions: [
      q('node-1', 'What is Node.js?', [
        'A JavaScript framework for building UIs',
        'A JavaScript runtime built on V8 that runs outside the browser',
        'A database for JavaScript objects',
        'A compiler from JavaScript to C',
      ], 1, 'Node.js runs JavaScript on the server using Chrome\'s V8 engine and an event loop.'),
      q('node-2', 'Which callback runs first: setTimeout(fn, 0) or Promise.resolve().then(fn)?', [
        'setTimeout',
        'It is random',
        'The promise callback',
        'Both run at the same time',
      ], 2, 'Promise callbacks are microtasks, which run before the next timer (macrotask).'),
      q('node-3', 'What is package-lock.json for?', [
        'It records the exact installed dependency versions for reproducible installs',
        'It stops packages from being installed',
        'It stores npm login credentials',
        'It lists scripts to run',
      ], 0, 'The lock file pins the full dependency tree so every install gets the same versions.'),
      q('node-4', 'How do you read the environment variable PORT?', ['env("PORT")', 'window.env.PORT', 'require("PORT")', 'process.env.PORT'], 3,
        'Environment variables are exposed on process.env, always as strings (or undefined).'),
      q('node-5', 'Why avoid fs.readFileSync inside a request handler?', [
        'It cannot read text files',
        'It blocks the event loop, so every other request waits',
        'It is deprecated',
        'It only works on Windows',
      ], 1, 'Synchronous I/O blocks the single JavaScript thread; use fs.promises instead.'),
      q('node-6', 'In Express, what does middleware call to pass control to the next handler?', ['next()', 'return true', 'res.continue()', 'app.pass()'], 0,
        'Calling next() hands the request to the next middleware; next(err) jumps to error handlers.'),
    ],
  },
];

export const proficiencyFor = (score: number): 'beginner' | 'intermediate' | 'advanced' | 'expert' => {
  if (score >= 90) return 'expert';
  if (score >= 75) return 'advanced';
  if (score >= 50) return 'intermediate';
  return 'beginner';
};

export const scoreAnswers = (assessment: Assessment, answers: Record<string, number>) => {
  const correct = assessment.questions.filter(question => answers[question.id] === question.answer).length;
  const total = assessment.questions.length;
  const score = Math.round((correct / total) * 100);
  return { correct, total, score, proficiency: proficiencyFor(score) };
};
