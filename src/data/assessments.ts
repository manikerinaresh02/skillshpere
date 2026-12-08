// Built-in skill assessments. Every question is multiple choice with one correct
// option (`answer` is its index in `options`). Each assessment holds a pool of
// questions; an attempt draws QUESTIONS_PER_ATTEMPT of them (see drawQuestions),
// so retakes see a different mix. Options must not depend on their order
// ("all of the above"), because they are shuffled.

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
      q("react-7", "What is the main purpose of useRef?", [
        "To trigger a re-render when a value changes",
        "To hold a mutable value or DOM node that persists across renders without causing re-renders",
        "To fetch data from an API",
        "To share state between unrelated components",
      ], 1, "A ref keeps the same object between renders; changing .current does not re-render the component."),
      q("react-8", "What problem does the Context API solve?", [
        "Passing data deeply without threading props through every level",
        "Making components render faster",
        "Replacing all component state",
        "Running effects on the server",
      ], 0, "Context lets a provider make a value available to any descendant, avoiding long prop chains."),
      q("react-9", "What is a controlled input in React?", [
        "An input that cannot be edited",
        "An input styled by a CSS framework",
        "An input whose value comes from React state and updates through onChange",
        "An input inside a form tag",
      ], 2, "In a controlled input, React state is the single source of truth for the value."),
      q("react-10", "What does useMemo do?", [
        "Stores state in the browser",
        "Runs code after every render",
        "Creates a new component",
        "Remembers a computed value and recalculates it only when its dependencies change",
      ], 3, "useMemo caches the result of an expensive calculation between renders."),
      q("react-11", "Which of these breaks the rules of hooks?", [
        "Calling useState at the top of a component",
        "Calling a hook inside an if statement",
        "Calling hooks from a custom hook",
        "Calling useEffect after useState",
      ], 1, "Hooks must be called in the same order on every render, so they cannot be called conditionally."),
      q("react-12", "What does a React Fragment (<>...</>) let you do?", [
        "Return several elements without adding an extra DOM node",
        "Load a component lazily",
        "Catch errors in children",
        "Render into a different DOM node",
      ], 0, "Fragments group children without wrapping them in an extra element."),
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
      q("js-7", "What does Array.prototype.map return?", [
        "The original array, changed in place",
        "A single value",
        "A new array with the callback's result for each element",
        "Nothing (undefined)",
      ], 2, "map creates a new array of the same length containing each callback result."),
      q("js-8", "What is a closure?", [
        "A function that remembers variables from the scope where it was created",
        "A way to close a browser tab",
        "A function with no parameters",
        "An object that cannot be changed",
      ], 0, "Closures let inner functions keep access to outer variables even after the outer function has returned."),
      q("js-9", "What does the ?? operator do?", [
        "Checks strict equality",
        "Returns the right side only when the left side is null or undefined",
        "Returns the right side when the left side is any falsy value",
        "Throws an error if the left side is null",
      ], 1, "Nullish coalescing treats 0, '' and false as real values, unlike ||."),
      q("js-10", "What does async/await do with a promise?", [
        "Makes the promise run faster",
        "Converts it into a callback",
        "Cancels it",
        "Lets you wait for it with code that reads like synchronous code",
      ], 3, "await pauses the async function until the promise settles, then resumes with its value."),
      q("js-11", "What does const prevent?", [
        "Changing the contents of an object",
        "Reassigning the variable to a new value",
        "Using the variable in a function",
        "Declaring the variable inside a block",
      ], 1, "const blocks reassignment of the binding, but an object it points to can still be modified."),
      q("js-12", "What does [...a, ...b] produce for two arrays a and b?", [
        "A new array with the elements of a followed by the elements of b",
        "An array of two arrays",
        "The sum of the arrays",
        "A syntax error",
      ], 0, "The spread syntax expands each array's elements into the new array literal."),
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
      q("ts-7", "What does the 'unknown' type require before you use a value?", [
        "Nothing; it behaves like any",
        "Narrowing its type, for example with typeof, before using it",
        "Converting it to a string",
        "Declaring it with let",
      ], 1, "unknown is the type-safe counterpart of any: you must check what it is first."),
      q("ts-8", "What does Partial<User> produce?", [
        "A User with all properties required",
        "A User with only its first property",
        "A type with every User property made optional",
        "A union of User's property names",
      ], 2, "Partial maps over a type and adds ? to every property."),
      q("ts-9", "What is a union type such as string | number?", [
        "A value that can be either a string or a number",
        "A value that is both a string and a number",
        "An array of strings and numbers",
        "A runtime check",
      ], 0, "A union allows any one of its member types."),
      q("ts-10", "Where do TypeScript types exist at runtime?", [
        "In the browser's memory",
        "In a separate .types file that is loaded",
        "Inside every object as a hidden property",
        "Nowhere: they are removed when the code is compiled to JavaScript",
      ], 3, "Types are erased during compilation, so runtime checks must use JavaScript itself."),
      q("ts-11", "What does keyof User give you?", [
        "The values of User's properties",
        "A union of User's property names",
        "The number of properties",
        "A copy of User",
      ], 1, "keyof produces a union of string literal types, one per property name."),
      q("ts-12", "Why use a generic function like function first<T>(items: T[]): T?", [
        "To keep the link between the input and output types for any element type",
        "To make the function run faster",
        "To allow any number of arguments",
        "To disable type checking",
      ], 0, "Generics let one function work for many types while preserving type information."),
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
      q("py-7", "What does a list comprehension like [x * 2 for x in nums] produce?", [
        "A generator that must be iterated",
        "A dictionary",
        "A new list with each element doubled",
        "The original list, changed in place",
      ], 2, "List comprehensions build a new list from an expression applied to each item."),
      q("py-8", "What is the difference between a list and a tuple?", [
        "Lists are mutable, tuples are immutable",
        "Tuples can only hold numbers",
        "Lists cannot hold duplicates",
        "There is no difference",
      ], 0, "Tuples cannot be changed after creation, which also makes them usable as dictionary keys."),
      q("py-9", "What does 'with open(path) as f:' guarantee?", [
        "The file is read faster",
        "The file is closed when the block ends, even if an error occurs",
        "The file is created if missing",
        "The file is locked for other programs",
      ], 1, "The with statement uses a context manager that cleans up when the block exits."),
      q("py-10", "What does dict.get('key', 0) return when 'key' is missing?", [
        "It raises KeyError",
        "None",
        "The string 'key'",
        "0",
      ], 3, "get returns the default you pass instead of raising an error."),
      q("py-11", "What does *args collect in a function definition?", [
        "Extra keyword arguments as a dictionary",
        "Extra positional arguments as a tuple",
        "Only the first argument",
        "Global variables",
      ], 1, "*args gathers additional positional arguments; **kwargs gathers keyword ones."),
      q("py-12", "Which keyword creates a generator function?", [
        "yield",
        "return",
        "async",
        "lambda",
      ], 0, "A function containing yield returns a generator that produces values lazily."),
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
      q("sql-7", "What does a LEFT JOIN return?", [
        "Only rows that match in both tables",
        "All rows from the right table only",
        "All rows from the left table, with matching right-table rows or NULLs",
        "Every combination of rows from both tables",
      ], 2, "Rows from the left table are kept even when there is no match."),
      q("sql-8", "Which clause filters groups after GROUP BY?", [
        "HAVING",
        "WHERE",
        "ORDER BY",
        "LIMIT",
      ], 0, "WHERE filters rows before grouping; HAVING filters the grouped results."),
      q("sql-9", "What does COUNT(*) count?", [
        "Only non-NULL values in the first column",
        "All rows, including those with NULLs",
        "Distinct rows only",
        "The number of columns",
      ], 1, "COUNT(*) counts rows; COUNT(column) skips NULLs in that column."),
      q("sql-10", "What is the main purpose of an index?", [
        "To enforce that a column is never empty",
        "To back up a table",
        "To encrypt a column",
        "To speed up lookups on the indexed columns",
      ], 3, "Indexes let the database find rows without scanning the whole table, at some cost to writes."),
      q("sql-11", "How do you check whether a column is empty (NULL)?", [
        "column = NULL",
        "column IS NULL",
        "column == NULL",
        "ISEMPTY(column)",
      ], 1, "NULL is not equal to anything, even NULL, so comparisons must use IS NULL."),
      q("sql-12", "What does a transaction guarantee?", [
        "A group of statements either all succeed or all are rolled back",
        "Queries run in parallel",
        "Data is stored in memory only",
        "Tables are locked forever",
      ], 0, "Transactions make several changes atomic: they commit together or not at all."),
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
      q("docker-7", "What is the difference between an image and a container?", [
        "They are the same thing",
        "A container is a template; an image is a running copy",
        "An image is a read-only template; a container is a running instance of it",
        "An image runs only on Linux",
      ], 2, "You build images and run containers from them; many containers can share one image."),
      q("docker-8", "What does EXPOSE 3000 in a Dockerfile do?", [
        "Documents that the app listens on port 3000; you still publish it with -p",
        "Opens port 3000 on the host automatically",
        "Blocks all other ports",
        "Sets an environment variable",
      ], 0, "EXPOSE is documentation and metadata; -p host:container actually publishes the port."),
      q("docker-9", "Why put COPY package.json and RUN npm install before COPY . . ?", [
        "It is required syntax",
        "So the dependency layer is cached and reused when only source code changes",
        "To make the image larger",
        "To run tests first",
      ], 1, "Docker caches layers; installing dependencies early avoids reinstalling on every code change."),
      q("docker-10", "What does a volume give a container?", [
        "More CPU",
        "A different operating system",
        "A faster network",
        "Storage that survives when the container is removed",
      ], 3, "Volumes keep data outside the container's writable layer, so it persists."),
      q("docker-11", "What does docker compose up do?", [
        "Builds a single image",
        "Starts all services defined in the compose file",
        "Deletes stopped containers",
        "Logs in to Docker Hub",
      ], 1, "Compose starts every service, network and volume described in compose.yaml."),
      q("docker-12", "Which file lists paths to leave out of the build context?", [
        ".dockerignore",
        ".gitignore",
        "Dockerfile.exclude",
        "docker.json",
      ], 0, ".dockerignore keeps files like node_modules and secrets out of the image build."),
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
      q("git-7", "What does git stash do?", [
        "Deletes uncommitted changes forever",
        "Pushes changes to the remote",
        "Saves uncommitted changes aside so you can restore them later",
        "Creates a new branch",
      ], 2, "git stash shelves your work; git stash pop brings it back."),
      q("git-8", "What is the difference between git fetch and git pull?", [
        "fetch downloads remote changes without merging; pull fetches and then merges",
        "They are identical",
        "pull only works on main",
        "fetch uploads your commits",
      ], 0, "fetch updates remote-tracking branches; pull also integrates them into your branch."),
      q("git-9", "How do you undo a commit that is already pushed and shared, safely?", [
        "git reset --hard and force-push",
        "git revert <commit>",
        "Delete the repository",
        "git stash",
      ], 1, "revert creates a new commit that undoes the change, without rewriting shared history."),
      q("git-10", "What does a merge conflict mean?", [
        "The remote is offline",
        "Git has lost your changes",
        "You have no permission to merge",
        "Both branches changed the same lines, so Git needs you to choose",
      ], 3, "Git marks the conflicting sections and waits for you to resolve and commit."),
      q("git-11", "What does git commit --amend do?", [
        "Creates a branch from the last commit",
        "Replaces the last commit with a new one that includes staged changes or a new message",
        "Reverts the last commit",
        "Pushes the last commit",
      ], 1, "Amend rewrites the most recent commit, so avoid it on commits others already have."),
      q("git-12", "What does .gitignore do?", [
        "Tells Git which untracked files to leave out",
        "Deletes files from history",
        "Hides files from the operating system",
        "Encrypts files",
      ], 0, "Ignored files are not added by git add; files already tracked must be removed separately."),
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
      q("node-7", "What is the event loop in Node.js?", [
        "A loop that restarts the server",
        "A loop inside every request handler",
        "The mechanism that runs callbacks when I/O and timers complete, on a single thread",
        "A way to run code in parallel threads",
      ], 2, "Node offloads I/O and processes completed work through the event loop."),
      q("node-8", "Why should a Node.js API use environment variables for secrets?", [
        "So secrets stay out of the code and repository",
        "Because files cannot be read",
        "To make requests faster",
        "Because npm requires it",
      ], 0, "Configuration like keys and passwords belongs in the environment, not in source control."),
      q("node-9", "What does 'await' do inside an Express route handler declared async?", [
        "Blocks the whole server until the promise settles",
        "Pauses only that handler until the promise settles, letting other requests run",
        "Converts the response to JSON",
        "Sends the response immediately",
      ], 1, "await suspends the async function without blocking the event loop."),
      q("node-10", "What does npm ci do differently from npm install?", [
        "It updates every package to the latest version",
        "It only installs dev dependencies",
        "It publishes the package",
        "It installs exactly what package-lock.json lists and fails if it does not match package.json",
      ], 3, "npm ci gives clean, reproducible installs, which is why CI pipelines use it."),
      q("node-11", "Which HTTP status code means 'resource created'?", [
        "200",
        "201",
        "204",
        "404",
      ], 1, "201 Created is returned after a successful POST that creates something."),
      q("node-12", "What does module.exports or export do?", [
        "Makes values available to other files that import the module",
        "Runs the module in a new process",
        "Publishes the module to npm",
        "Hides the module from other files",
      ], 0, "Exports define a module's public interface."),
    ],
  },
  {
    id: 'java',
    skill: 'java',
    title: 'Java',
    difficulty: 'beginner',
    timeLimitMinutes: 10,
    passingScore: 70,
    questions: [
      q("java-1", "What is the difference between == and .equals() for two String objects?", [
        "== compares references; .equals() compares the characters",
        "They always give the same result",
        "== compares characters; .equals() compares references",
        "Strings cannot be compared",
      ], 0, "Two different String objects with the same text are equal() but not necessarily =="),
      q("java-2", "Which keyword makes a variable's value unchangeable after it is assigned?", [
        "static",
        "final",
        "const",
        "sealed",
      ], 1, "A final variable can be assigned once; const is reserved but unused in Java."),
      q("java-3", "What happens when you call a method on a null reference?", [
        "It returns null",
        "It returns 0",
        "A NullPointerException is thrown",
        "The method is skipped silently",
      ], 2, "Dereferencing null throws NullPointerException at runtime."),
      q("java-4", "Which collection stores key-value pairs?", [
        "ArrayList",
        "HashSet",
        "LinkedList",
        "HashMap",
      ], 3, "Map implementations such as HashMap associate keys with values."),
      q("java-5", "What does 'static' mean on a method?", [
        "It belongs to the class, so it can be called without creating an object",
        "It cannot be overridden or called",
        "It runs on a separate thread",
        "It returns a constant value",
      ], 0, "Static members belong to the class rather than to any instance."),
      q("java-6", "What must a class do when it implements an interface?", [
        "Extend another class",
        "Provide implementations for the interface's abstract methods (or be abstract itself)",
        "Declare all its fields final",
        "Have a main method",
      ], 1, "Implementing an interface is a promise to provide its methods."),
      q("java-7", "Which exceptions must be caught or declared with throws?", [
        "Unchecked exceptions such as NullPointerException",
        "Errors such as OutOfMemoryError",
        "Checked exceptions such as IOException",
        "No exceptions ever need declaring",
      ], 2, "The compiler enforces handling of checked exceptions only."),
      q("java-8", "Why can't you write List<int> in Java?", [
        "Lists cannot hold numbers",
        "int is too large for a list",
        "It is allowed in all Java versions",
        "Generics only work with objects, so you use List<Integer>",
      ], 3, "Primitive types are boxed (int to Integer) to be used with generics."),
      q("java-9", "What does the JVM do?", [
        "Runs compiled Java bytecode on any platform it supports",
        "Compiles Java source into C++",
        "Edits Java files",
        "Stores Java packages online",
      ], 0, "javac produces bytecode, and the JVM executes it, which makes Java portable."),
      q("java-10", "What is method overloading?", [
        "Replacing a parent class's method in a subclass",
        "Several methods with the same name but different parameter lists",
        "Calling a method too many times",
        "A method that calls itself",
      ], 1, "Overloading is resolved at compile time by parameter types; overriding is replacing an inherited method."),
    ],
  },
  {
    id: 'aws',
    skill: 'aws',
    title: 'AWS',
    difficulty: 'beginner',
    timeLimitMinutes: 10,
    passingScore: 70,
    questions: [
      q("aws-1", "Which AWS service stores files as objects in buckets?", [
        "EC2",
        "RDS",
        "S3",
        "Lambda",
      ], 2, "Amazon S3 is object storage organised into buckets."),
      q("aws-2", "What is Amazon EC2?", [
        "Virtual servers you can start, size and stop on demand",
        "A managed email service",
        "A content delivery network",
        "A billing dashboard",
      ], 0, "EC2 provides resizable virtual machines (instances)."),
      q("aws-3", "What does AWS Lambda let you do?", [
        "Rent a physical server",
        "Run code in response to events without managing servers",
        "Register domain names",
        "Store relational data",
      ], 1, "Lambda is serverless compute: you upload a function and AWS runs it on demand."),
      q("aws-4", "Which service gives you a managed relational database such as PostgreSQL or MySQL?", [
        "DynamoDB",
        "S3",
        "CloudFront",
        "Amazon RDS",
      ], 3, "RDS runs and maintains relational database engines for you."),
      q("aws-5", "What is IAM used for?", [
        "Monitoring CPU usage",
        "Controlling who can access which AWS resources and actions",
        "Sending notifications",
        "Hosting static sites",
      ], 1, "Identity and Access Management defines users, roles and permission policies."),
      q("aws-6", "What is the principle of least privilege?", [
        "Give each user or service only the permissions it needs",
        "Give everyone admin access to save time",
        "Use one shared account for the team",
        "Disable all permissions by default and never grant any",
      ], 0, "Limiting permissions reduces the damage if credentials leak."),
      q("aws-7", "What is an AWS Region?", [
        "A pricing plan",
        "A single data centre",
        "A separate geographic area containing multiple Availability Zones",
        "A type of virtual machine",
      ], 2, "Regions are independent geographic areas; each has several isolated zones."),
      q("aws-8", "Why spread an application across multiple Availability Zones?", [
        "It is cheaper",
        "It is required for S3",
        "To use more IAM users",
        "So the app keeps running if one zone fails",
      ], 3, "AZs are isolated data centres, so using several improves availability."),
      q("aws-9", "What does Amazon CloudFront do?", [
        "Caches and serves content from edge locations close to users",
        "Runs containers",
        "Stores logs",
        "Manages DNS only",
      ], 0, "CloudFront is AWS's content delivery network."),
      q("aws-10", "Where should an application running on EC2 get its AWS credentials?", [
        "Hard-coded in the source code",
        "From an IAM role attached to the instance",
        "From a public S3 file",
        "From the user's browser",
      ], 1, "Instance roles provide temporary credentials automatically, so no keys are stored in code."),
    ],
  },
  {
    id: 'machine-learning',
    skill: 'machine learning',
    title: 'Machine Learning',
    difficulty: 'intermediate',
    timeLimitMinutes: 10,
    passingScore: 70,
    questions: [
      q("ml-1", "What is supervised learning?", [
        "Learning from labelled examples to predict a known target",
        "Finding groups in data without labels",
        "A model that supervises other models",
        "Learning only from images",
      ], 0, "Supervised learning uses input-output pairs, such as emails labelled spam or not spam."),
      q("ml-2", "What is overfitting?", [
        "A model that is too simple to learn the pattern",
        "A model that fits training data very well but performs poorly on new data",
        "A dataset with too many rows",
        "Training that stops too early",
      ], 1, "An overfit model memorises noise in the training set instead of the general pattern."),
      q("ml-3", "Why do you keep a separate test set?", [
        "To train the model faster",
        "To increase the amount of training data",
        "To estimate how the model performs on data it has never seen",
        "To store the model's weights",
      ], 2, "Evaluating on unseen data gives an honest estimate of real-world performance."),
      q("ml-4", "Which task is classification?", [
        "Predicting a house price",
        "Forecasting tomorrow's temperature",
        "Grouping customers without labels",
        "Predicting whether a transaction is fraud or not",
      ], 3, "Classification predicts a category; predicting a number is regression."),
      q("ml-5", "What does k-means do?", [
        "Groups unlabelled data into k clusters",
        "Predicts k future values",
        "Chooses the k best features",
        "Trains k neural networks",
      ], 0, "k-means is an unsupervised algorithm that assigns points to the nearest of k centroids."),
      q("ml-6", "Why is accuracy misleading when 99% of examples are one class?", [
        "Accuracy cannot be computed in that case",
        "A model that always predicts the majority class scores 99% while being useless",
        "Accuracy is always 50% then",
        "It is not misleading",
      ], 1, "With imbalanced classes, use precision, recall or F1 instead."),
      q("ml-7", "What does gradient descent do?", [
        "Splits data into folds",
        "Removes missing values",
        "Adjusts model parameters step by step to reduce the loss",
        "Chooses the learning rate automatically",
      ], 2, "It follows the negative gradient of the loss to find better parameters."),
      q("ml-8", "What is a feature?", [
        "The model's output",
        "A bug in the model",
        "The training algorithm",
        "An input variable the model uses to make predictions",
      ], 3, "Features are the measurable properties fed into a model, such as age or price."),
      q("ml-9", "Why scale features (for example to mean 0, standard deviation 1)?", [
        "So features on large scales do not dominate distance- or gradient-based models",
        "To make the dataset smaller",
        "To remove outliers completely",
        "Because all models require it",
      ], 0, "Scaling helps algorithms like k-NN, SVMs and gradient descent behave well."),
      q("ml-10", "What is cross-validation?", [
        "Checking labels by hand",
        "Training and evaluating on several different splits of the data and averaging the results",
        "Using two different models together",
        "Validating the input format",
      ], 1, "k-fold cross-validation gives a more reliable estimate than a single split."),
    ],
  },
  {
    id: 'html-css',
    skill: 'html',
    title: 'HTML and CSS',
    difficulty: 'beginner',
    timeLimitMinutes: 10,
    passingScore: 70,
    questions: [
      q("web-1", "Which element should wrap the main navigation links of a page?", [
        "<nav>",
        "<div class=\"menu\">",
        "<section>",
        "<links>",
      ], 0, "Semantic elements like <nav> help screen readers and search engines."),
      q("web-2", "Why does an <img> need an alt attribute?", [
        "To set the image size",
        "It describes the image for screen readers and when the image fails to load",
        "To make the image load faster",
        "It is only for SEO and has no other use",
      ], 1, "alt text is essential for accessibility; use alt=\"\" for purely decorative images."),
      q("web-3", "In the CSS box model, what sits between the content and the border?", [
        "Margin",
        "Outline",
        "Padding",
        "Shadow",
      ], 2, "From inside out: content, padding, border, margin."),
      q("web-4", "What does box-sizing: border-box change?", [
        "It removes the border",
        "It adds a shadow to the box",
        "It makes the box a flex container",
        "Width and height include padding and border",
      ], 3, "With border-box, a 200px-wide element stays 200px wide whatever its padding."),
      q("web-5", "Which selector is more specific: #header or .header?", [
        "#header (an id)",
        ".header (a class)",
        "They are equal",
        "Whichever comes last",
      ], 0, "Id selectors outrank class selectors in specificity."),
      q("web-6", "Which CSS makes child elements line up in a row with space between them?", [
        "display: block; float: left",
        "display: flex; justify-content: space-between",
        "position: absolute",
        "text-align: justify",
      ], 1, "Flexbox lays out children along a main axis and distributes space between them."),
      q("web-7", "What is a media query used for?", [
        "Embedding video",
        "Loading fonts",
        "Applying styles only when conditions such as screen width match",
        "Querying a database from CSS",
      ], 2, "@media (max-width: 600px) { ... } is the basis of responsive design."),
      q("web-8", "Which unit is relative to the root element's font size?", [
        "px",
        "em",
        "vh",
        "rem",
      ], 3, "rem stays consistent across components; em depends on the parent's font size."),
      q("web-9", "How do you connect a <label> to an <input>?", [
        "Give the input an id and the label a matching for attribute",
        "Put them in the same <div>",
        "Give both the same class",
        "Labels connect automatically",
      ], 0, "Linked labels make the input easier to click and are read by screen readers."),
      q("web-10", "What does position: sticky do?", [
        "Removes the element from the page",
        "Behaves normally until scrolling reaches a threshold, then sticks in place",
        "Fixes the element to the window from the start",
        "Makes the element draggable",
      ], 1, "Sticky elements act like relative positioning until their offset is reached."),
    ],
  },
  {
    id: 'linux',
    skill: 'linux',
    title: 'Linux',
    difficulty: 'beginner',
    timeLimitMinutes: 10,
    passingScore: 70,
    questions: [
      q("linux-1", "Which command lists the files in the current directory?", [
        "ls",
        "cd",
        "pwd",
        "cat",
      ], 0, "ls lists directory contents; add -la to include hidden files and details."),
      q("linux-2", "What does pwd print?", [
        "The current user's password",
        "The full path of the current directory",
        "A list of running processes",
        "The system's power state",
      ], 1, "pwd stands for print working directory."),
      q("linux-3", "What does chmod 755 script.sh do?", [
        "Deletes the file",
        "Changes its owner",
        "Gives the owner read, write and execute; others read and execute",
        "Makes it read-only for everyone",
      ], 2, "7 = rwx for the owner, 5 = r-x for group and others."),
      q("linux-4", "Which command searches file contents for a pattern?", [
        "find",
        "locate",
        "ls",
        "grep",
      ], 3, "grep prints lines that match a pattern; find searches for files by name and attributes."),
      q("linux-5", "What does the | (pipe) do in cmd1 | cmd2?", [
        "Sends cmd1's output to cmd2 as input",
        "Runs both commands at the same time without connecting them",
        "Runs cmd2 only if cmd1 fails",
        "Saves the output to a file",
      ], 0, "Pipes chain commands, for example ps aux | grep node."),
      q("linux-6", "What does sudo do?", [
        "Switches to a different directory",
        "Runs a command with administrator (root) privileges",
        "Shuts down the system",
        "Updates the shell",
      ], 1, "sudo runs one command as another user, usually root, after checking permissions."),
      q("linux-7", "How do you follow a log file as new lines are written?", [
        "cat -f app.log",
        "less app.log",
        "tail -f app.log",
        "head app.log",
      ], 2, "tail -f keeps the file open and prints new lines as they arrive."),
      q("linux-8", "What does > do in echo hi > out.txt?", [
        "Appends to out.txt",
        "Reads from out.txt",
        "Compares the two values",
        "Overwrites out.txt with the command's output",
      ], 3, "> overwrites, >> appends."),
      q("linux-9", "Which command shows running processes?", [
        "ps",
        "df",
        "du",
        "whoami",
      ], 0, "ps aux lists processes; top and htop show them live."),
      q("linux-10", "What does an absolute path start with?", [
        "./",
        "/",
        "~/data only",
        "A drive letter such as C:",
      ], 1, "Absolute paths start at the root directory /, for example /var/log."),
    ],
  },
  {
    id: 'data-structures',
    skill: 'data structures',
    title: 'Data Structures',
    difficulty: 'intermediate',
    timeLimitMinutes: 10,
    passingScore: 70,
    questions: [
      q("dsa-1", "What is the average time to look up a key in a hash table?", [
        "O(1)",
        "O(log n)",
        "O(n)",
        "O(n log n)",
      ], 0, "Hashing jumps straight to a bucket, so average lookups are constant time."),
      q("dsa-2", "Which structure follows Last In, First Out (LIFO)?", [
        "Queue",
        "Stack",
        "Heap",
        "Linked list",
      ], 1, "A stack pops the most recently pushed item first, like a pile of plates."),
      q("dsa-3", "Which structure follows First In, First Out (FIFO)?", [
        "Stack",
        "Binary tree",
        "Queue",
        "Hash set",
      ], 2, "Queues serve items in the order they arrived."),
      q("dsa-4", "What is the time to search a sorted array with binary search?", [
        "O(1)",
        "O(n)",
        "O(n\u00b2)",
        "O(log n)",
      ], 3, "Each comparison halves the remaining range."),
      q("dsa-5", "What is the main advantage of a linked list over an array?", [
        "Inserting or removing at a known node is O(1) without shifting elements",
        "Faster access to the i-th element",
        "It uses less memory per element",
        "It is always sorted",
      ], 0, "Arrays need shifting on insert; linked lists just relink pointers, but lose O(1) indexing."),
      q("dsa-6", "In a binary search tree, where are values smaller than a node stored?", [
        "In its right subtree",
        "In its left subtree",
        "At the root",
        "In a separate list",
      ], 1, "Left subtree < node < right subtree, which allows fast searching when balanced."),
      q("dsa-7", "Which structure gives quick access to the smallest (or largest) item?", [
        "Stack",
        "Queue",
        "Heap (priority queue)",
        "Hash table",
      ], 2, "A min-heap keeps the smallest item at the top, retrievable in O(1)."),
      q("dsa-8", "Which traversal visits a graph level by level from a start node?", [
        "Depth-first search",
        "In-order traversal",
        "Post-order traversal",
        "Breadth-first search",
      ], 3, "BFS uses a queue and finds shortest paths in unweighted graphs."),
      q("dsa-9", "What does O(n\u00b2) usually indicate?", [
        "Two nested loops over the input",
        "A single loop",
        "Constant time",
        "Halving the input each step",
      ], 0, "Comparing every item with every other item grows quadratically."),
      q("dsa-10", "Which structure removes duplicates automatically?", [
        "Array",
        "Set",
        "Stack",
        "Queue",
      ], 1, "A set stores each distinct value once."),
    ],
  },
];

/** How many questions one attempt asks, drawn from the assessment's pool. */
export const QUESTIONS_PER_ATTEMPT = 6;

const shuffled = <T,>(items: T[], random: () => number): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

/**
 * One attempt's questions: a random selection from the pool, each with its
 * options in a random order (the correct answer's index moves with it).
 */
export const drawQuestions = (assessment: Assessment, random: () => number = Math.random): Assessment => {
  const picked = shuffled(assessment.questions, random).slice(0, QUESTIONS_PER_ATTEMPT);
  return {
    ...assessment,
    questions: picked.map(question => {
      const order = shuffled(question.options.map((_, index) => index), random);
      return { ...question, options: order.map(index => question.options[index]), answer: order.indexOf(question.answer) };
    }),
  };
};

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
