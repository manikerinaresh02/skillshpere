-- Real data behind the dashboard: cached job-market data from Adzuna, a catalog
-- of learning resources, and each user's learning activity and assessment results.

-- ---------------------------------------------------------------------------
-- Job-market data (written only by the market-data Edge Function)
-- ---------------------------------------------------------------------------

-- Raw Adzuna responses, shared by all users so the API quota is spent once.
CREATE TABLE public.market_cache (
  key text PRIMARY KEY,
  data jsonb NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now()
);

-- One row per country, skill and day: the job-count history behind the trend charts.
CREATE TABLE public.market_skill_snapshots (
  country text NOT NULL CHECK (char_length(country) = 2),
  skill text NOT NULL CHECK (char_length(skill) BETWEEN 1 AND 60),
  day date NOT NULL DEFAULT current_date,
  job_count integer NOT NULL CHECK (job_count >= 0),
  mean_salary numeric CHECK (mean_salary IS NULL OR mean_salary >= 0),
  PRIMARY KEY (country, skill, day)
);

-- Both tables are reached only through the Edge Function (service role), which
-- bypasses RLS. Enabling RLS with no policies keeps them closed to the public API.
ALTER TABLE public.market_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.market_skill_snapshots ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- Learning resource catalog
-- ---------------------------------------------------------------------------

CREATE TABLE public.learning_resources (
  id text PRIMARY KEY CHECK (id ~ '^[a-z0-9-]+$'),
  title text NOT NULL,
  provider text NOT NULL,
  url text NOT NULL CHECK (url ~ '^https://'),
  description text NOT NULL,
  type text NOT NULL CHECK (type IN ('course', 'project', 'resource')),
  skills text[] NOT NULL CHECK (cardinality(skills) > 0),
  level text NOT NULL CHECK (level IN ('beginner', 'intermediate', 'advanced')),
  hours numeric NOT NULL CHECK (hours > 0),
  is_free boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX learning_resources_skills_idx ON public.learning_resources USING gin (skills);

ALTER TABLE public.learning_resources ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read the resource catalog"
  ON public.learning_resources FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Admins can manage the resource catalog"
  ON public.learning_resources FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ---------------------------------------------------------------------------
-- Per-user learning data
-- ---------------------------------------------------------------------------

-- Resources a user has added to their learning path.
CREATE TABLE public.user_learning_items (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  resource_id text NOT NULL REFERENCES public.learning_resources(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'in_progress', 'completed')),
  progress integer NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, resource_id)
);

-- Time spent learning, logged by the user or recorded by an assessment.
CREATE TABLE public.learning_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  resource_id text REFERENCES public.learning_resources(id) ON DELETE SET NULL,
  skill text CHECK (skill IS NULL OR char_length(skill) BETWEEN 1 AND 60),
  kind text NOT NULL DEFAULT 'study' CHECK (kind IN ('study', 'assessment')),
  minutes integer NOT NULL CHECK (minutes BETWEEN 1 AND 1440),
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX learning_activity_user_time_idx ON public.learning_activity (user_id, occurred_at DESC);

-- Thumbs up / down on a recommendation.
CREATE TABLE public.recommendation_feedback (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  resource_id text NOT NULL REFERENCES public.learning_resources(id) ON DELETE CASCADE,
  helpful boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, resource_id)
);

-- Completed skill assessments.
CREATE TABLE public.skill_assessment_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assessment_id text NOT NULL CHECK (char_length(assessment_id) BETWEEN 1 AND 60),
  skill text NOT NULL CHECK (char_length(skill) BETWEEN 1 AND 60),
  score integer NOT NULL CHECK (score BETWEEN 0 AND 100),
  correct_answers integer NOT NULL CHECK (correct_answers >= 0),
  total_questions integer NOT NULL CHECK (total_questions > 0 AND correct_answers <= total_questions),
  time_taken_seconds integer NOT NULL CHECK (time_taken_seconds >= 0),
  proficiency text NOT NULL CHECK (proficiency IN ('beginner', 'intermediate', 'advanced', 'expert')),
  completed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX skill_assessment_results_user_idx ON public.skill_assessment_results (user_id, completed_at DESC);

ALTER TABLE public.user_learning_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendation_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_assessment_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own learning items"
  ON public.user_learning_items FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users read their own activity"
  ON public.learning_activity FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users log their own activity"
  ON public.learning_activity FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users delete their own activity"
  ON public.learning_activity FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users manage their own feedback"
  ON public.recommendation_feedback FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users read their own assessment results"
  ON public.skill_assessment_results FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users save their own assessment results"
  ON public.skill_assessment_results FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Keep updated_at / completed_at accurate on learning items.
CREATE OR REPLACE FUNCTION public.touch_learning_item()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  IF NEW.status = 'completed' THEN
    NEW.progress := 100;
    NEW.completed_at := coalesce(NEW.completed_at, now());
  ELSE
    NEW.completed_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER touch_learning_item
  BEFORE INSERT OR UPDATE ON public.user_learning_items
  FOR EACH ROW EXECUTE FUNCTION public.touch_learning_item();

-- ---------------------------------------------------------------------------
-- Seed the catalog with well-known, freely reachable learning resources.
-- Skills use the canonical lower-case names from supabase/functions/_shared/skills.ts.
-- ---------------------------------------------------------------------------

INSERT INTO public.learning_resources (id, title, provider, url, description, type, skills, level, hours, is_free) VALUES
  ('react-learn', 'Learn React', 'react.dev', 'https://react.dev/learn', 'The official React course: components, props, state, effects and hooks, with interactive exercises.', 'course', ARRAY['react','javascript'], 'beginner', 12, true),
  ('react-tic-tac-toe', 'Tutorial: Tic-Tac-Toe', 'react.dev', 'https://react.dev/learn/tutorial-tic-tac-toe', 'Build a small game step by step to learn the core React concepts in practice.', 'project', ARRAY['react'], 'beginner', 3, true),
  ('react-escape-hatches', 'React Escape Hatches', 'react.dev', 'https://react.dev/learn/escape-hatches', 'Refs, effects, custom hooks and when you don''t need an effect: the parts that trip up intermediate developers.', 'resource', ARRAY['react'], 'intermediate', 5, true),
  ('react-ts-cheatsheet', 'React TypeScript Cheatsheet', 'Community', 'https://react-typescript-cheatsheet.netlify.app/', 'Patterns for typing components, hooks, context and events in React with TypeScript.', 'resource', ARRAY['react','typescript'], 'intermediate', 4, true),
  ('nextjs-learn', 'Next.js Learn Course', 'Vercel', 'https://nextjs.org/learn', 'Build a full dashboard app with the Next.js App Router, data fetching, auth and deployment.', 'course', ARRAY['next.js','react','typescript'], 'intermediate', 12, true),
  ('full-stack-open', 'Full Stack Open', 'University of Helsinki', 'https://fullstackopen.com/en/', 'A university course on modern web apps: React, Redux, Node.js, MongoDB, GraphQL, TypeScript and testing.', 'course', ARRAY['react','node.js','javascript','typescript','graphql','mongodb'], 'intermediate', 150, true),
  ('fso-part3-rest-api', 'Programming a Server with Node.js and Express', 'University of Helsinki', 'https://fullstackopen.com/en/part3', 'Build and deploy a REST API backend with Express and MongoDB as part of Full Stack Open.', 'project', ARRAY['node.js','express','mongodb'], 'intermediate', 20, true),
  ('mdn-js-guide', 'MDN JavaScript Guide', 'MDN Web Docs', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide', 'A thorough guide to the JavaScript language, from grammar and types to promises and modules.', 'resource', ARRAY['javascript'], 'beginner', 20, true),
  ('javascript-info', 'The Modern JavaScript Tutorial', 'javascript.info', 'https://javascript.info/', 'From the basics to advanced topics like closures, prototypes, async/await and the event loop.', 'course', ARRAY['javascript'], 'beginner', 40, true),
  ('eloquent-javascript', 'Eloquent JavaScript', 'Marijn Haverbeke', 'https://eloquentjavascript.net/', 'A book about programming with JavaScript, with exercises and projects.', 'resource', ARRAY['javascript'], 'intermediate', 30, true),
  ('odin-fullstack-js', 'Full Stack JavaScript Path', 'The Odin Project', 'https://www.theodinproject.com/paths/full-stack-javascript', 'A project-based curriculum covering JavaScript, React, Node.js, databases and Git.', 'course', ARRAY['javascript','react','node.js','git','html','css'], 'beginner', 400, true),
  ('mdn-learn-web', 'Learn Web Development', 'MDN Web Docs', 'https://developer.mozilla.org/en-US/docs/Learn', 'Structured lessons on HTML, CSS and JavaScript for building accessible websites.', 'course', ARRAY['html','css','javascript'], 'beginner', 40, true),
  ('css-grid-garden', 'Grid Garden', 'Codepip', 'https://cssgridgarden.com/', 'A game that teaches CSS Grid layout in short levels.', 'project', ARRAY['css'], 'beginner', 1, true),
  ('flexbox-froggy', 'Flexbox Froggy', 'Codepip', 'https://flexboxfroggy.com/', 'A game that teaches CSS Flexbox in short levels.', 'project', ARRAY['css'], 'beginner', 1, true),
  ('ts-handbook', 'The TypeScript Handbook', 'TypeScript', 'https://www.typescriptlang.org/docs/handbook/intro.html', 'The official guide to TypeScript''s type system, from everyday types to generics and narrowing.', 'resource', ARRAY['typescript'], 'beginner', 8, true),
  ('type-challenges', 'Type Challenges', 'GitHub', 'https://github.com/type-challenges/type-challenges', 'Puzzles that build deep knowledge of TypeScript''s type system, from easy to extreme.', 'project', ARRAY['typescript'], 'advanced', 20, true),
  ('nodejs-learn', 'Learn Node.js', 'Node.js', 'https://nodejs.org/en/learn/getting-started/introduction-to-nodejs', 'The official introduction to Node.js: modules, the event loop, async work, files and HTTP.', 'resource', ARRAY['node.js','javascript'], 'beginner', 8, true),
  ('express-guide', 'Express Getting Started', 'Express', 'https://expressjs.com/en/starter/installing.html', 'Set up an Express server, routing, middleware and static files.', 'resource', ARRAY['express','node.js'], 'beginner', 4, true),
  ('python-tutorial', 'The Python Tutorial', 'Python.org', 'https://docs.python.org/3/tutorial/', 'The official Python tutorial: data structures, modules, errors, classes and the standard library.', 'resource', ARRAY['python'], 'beginner', 15, true),
  ('automate-boring-stuff', 'Automate the Boring Stuff with Python', 'Al Sweigart', 'https://automatetheboringstuff.com/', 'Practical Python for beginners: files, spreadsheets, web scraping and automation.', 'course', ARRAY['python'], 'beginner', 30, true),
  ('cs50p', 'CS50''s Introduction to Programming with Python', 'Harvard', 'https://cs50.harvard.edu/python/', 'Harvard''s Python course: functions, exceptions, libraries, testing, file I/O, regex and OOP.', 'course', ARRAY['python'], 'beginner', 60, true),
  ('cs50x', 'CS50x: Introduction to Computer Science', 'Harvard', 'https://cs50.harvard.edu/x/', 'Harvard''s introduction to computer science, algorithms, C, Python, SQL and web development.', 'course', ARRAY['computer science','python','sql','c'], 'beginner', 100, true),
  ('kaggle-learn', 'Kaggle Learn', 'Kaggle', 'https://www.kaggle.com/learn', 'Short hands-on courses on Python, pandas, SQL, data visualisation and machine learning.', 'course', ARRAY['python','pandas','sql','machine learning'], 'beginner', 20, true),
  ('kaggle-titanic', 'Titanic: Machine Learning from Disaster', 'Kaggle', 'https://www.kaggle.com/competitions/titanic', 'The classic first machine-learning competition: predict survival from passenger data.', 'project', ARRAY['machine learning','python','pandas'], 'beginner', 6, true),
  ('google-ml-crash-course', 'Machine Learning Crash Course', 'Google', 'https://developers.google.com/machine-learning/crash-course', 'Google''s fast-paced introduction to machine learning with videos, visualisations and exercises.', 'course', ARRAY['machine learning'], 'beginner', 15, true),
  ('ml-specialization', 'Machine Learning Specialization', 'DeepLearning.AI / Stanford', 'https://www.coursera.org/specializations/machine-learning-introduction', 'Andrew Ng''s foundational machine-learning program: regression, neural networks, trees and recommenders.', 'course', ARRAY['machine learning','python'], 'intermediate', 90, false),
  ('fastai-course', 'Practical Deep Learning for Coders', 'fast.ai', 'https://course.fast.ai/', 'A top-down, code-first deep learning course using PyTorch and fastai.', 'course', ARRAY['machine learning','deep learning','python','pytorch'], 'intermediate', 40, true),
  ('pytorch-tutorials', 'PyTorch Tutorials', 'PyTorch', 'https://pytorch.org/tutorials/', 'Official tutorials on tensors, training loops, vision, NLP and deployment.', 'resource', ARRAY['pytorch','deep learning','python'], 'intermediate', 20, true),
  ('sklearn-tutorials', 'scikit-learn Tutorials', 'scikit-learn', 'https://scikit-learn.org/stable/tutorial/index.html', 'Official tutorials on statistical learning, model selection and text analysis.', 'resource', ARRAY['machine learning','python'], 'intermediate', 10, true),
  ('sqlbolt', 'SQLBolt', 'SQLBolt', 'https://sqlbolt.com/', 'Interactive lessons and exercises that teach SQL from SELECT to joins and aggregates.', 'course', ARRAY['sql'], 'beginner', 4, true),
  ('postgres-tutorial', 'PostgreSQL Tutorial', 'PostgreSQL', 'https://www.postgresql.org/docs/current/tutorial.html', 'The official PostgreSQL tutorial: tables, queries, joins, views, transactions and window functions.', 'resource', ARRAY['postgresql','sql'], 'beginner', 6, true),
  ('select-star-sql', 'Select Star SQL', 'Zi Chong Kao', 'https://selectstarsql.com/', 'An interactive book that teaches SQL by analysing a real dataset.', 'course', ARRAY['sql'], 'intermediate', 6, true),
  ('use-the-index-luke', 'Use The Index, Luke', 'Markus Winand', 'https://use-the-index-luke.com/', 'SQL indexing and query performance explained for developers.', 'resource', ARRAY['sql','postgresql'], 'advanced', 10, true),
  ('mongodb-university', 'MongoDB University', 'MongoDB', 'https://learn.mongodb.com/', 'Free official courses on MongoDB data modelling, queries, aggregation and drivers.', 'course', ARRAY['mongodb'], 'beginner', 10, true),
  ('docker-get-started', 'Docker Get Started', 'Docker', 'https://docs.docker.com/get-started/', 'The official guide to containers, images, Dockerfiles, volumes and Compose.', 'resource', ARRAY['docker'], 'beginner', 4, true),
  ('docker-curriculum', 'Docker for Beginners', 'docker-curriculum.com', 'https://docker-curriculum.com/', 'A hands-on tutorial that builds and deploys multi-container web apps with Docker.', 'project', ARRAY['docker'], 'beginner', 5, true),
  ('k8s-basics', 'Learn Kubernetes Basics', 'Kubernetes', 'https://kubernetes.io/docs/tutorials/kubernetes-basics/', 'Official interactive tutorial: deploy, expose, scale and update an app on a cluster.', 'resource', ARRAY['kubernetes'], 'beginner', 4, true),
  ('k8s-the-hard-way', 'Kubernetes The Hard Way', 'Kelsey Hightower', 'https://github.com/kelseyhightower/kubernetes-the-hard-way', 'Bootstrap a Kubernetes cluster by hand to understand every component.', 'project', ARRAY['kubernetes','linux'], 'advanced', 15, true),
  ('aws-skill-builder', 'AWS Skill Builder', 'Amazon Web Services', 'https://skillbuilder.aws/', 'AWS''s own learning center, including the free Cloud Practitioner Essentials course.', 'course', ARRAY['aws'], 'beginner', 6, true),
  ('aws-well-architected', 'AWS Well-Architected Framework', 'Amazon Web Services', 'https://aws.amazon.com/architecture/well-architected/', 'AWS''s guidance on designing secure, reliable, efficient and cost-effective cloud systems.', 'resource', ARRAY['aws','system design'], 'advanced', 8, true),
  ('cloud-resume-challenge', 'The Cloud Resume Challenge', 'Forrest Brazeal', 'https://cloudresumechallenge.dev/', 'Build and deploy a résumé site with serverless back end, infrastructure as code and CI/CD.', 'project', ARRAY['aws','terraform','devops'], 'intermediate', 30, true),
  ('terraform-tutorials', 'Terraform Tutorials', 'HashiCorp', 'https://developer.hashicorp.com/terraform/tutorials', 'Official tutorials on writing, planning and applying infrastructure as code.', 'resource', ARRAY['terraform','devops'], 'beginner', 8, true),
  ('roadmap-devops', 'DevOps Roadmap', 'roadmap.sh', 'https://roadmap.sh/devops', 'A community roadmap of the skills and tools a DevOps engineer needs, with linked resources.', 'resource', ARRAY['devops','linux','docker','kubernetes'], 'beginner', 3, true),
  ('linux-journey', 'Linux Journey', 'Linux Journey', 'https://linuxjourney.com/', 'Free lessons on the command line, text processing, permissions, processes and networking.', 'course', ARRAY['linux'], 'beginner', 10, true),
  ('graphql-learn', 'Introduction to GraphQL', 'GraphQL Foundation', 'https://graphql.org/learn/', 'The official introduction to GraphQL queries, schemas, types and best practices.', 'resource', ARRAY['graphql'], 'beginner', 4, true),
  ('apollo-odyssey', 'Apollo Odyssey', 'Apollo GraphQL', 'https://www.apollographql.com/tutorials/', 'Free interactive courses on building GraphQL servers and clients with Apollo.', 'course', ARRAY['graphql','node.js','react'], 'intermediate', 8, true),
  ('pro-git', 'Pro Git', 'git-scm.com', 'https://git-scm.com/book/en/v2', 'The complete book on Git: branching, remotes, rebasing, internals and workflows.', 'resource', ARRAY['git'], 'beginner', 10, true),
  ('learn-git-branching', 'Learn Git Branching', 'Peter Cottle', 'https://learngitbranching.js.org/', 'A visual, interactive way to learn branching, merging and rebasing.', 'project', ARRAY['git'], 'beginner', 3, true),
  ('go-tour', 'A Tour of Go', 'Go', 'https://go.dev/tour/', 'The official interactive introduction to Go: types, methods, interfaces and concurrency.', 'course', ARRAY['go'], 'beginner', 4, true),
  ('go-by-example', 'Go by Example', 'Mark McGranaghan', 'https://gobyexample.com/', 'Annotated example programs for every core Go feature.', 'resource', ARRAY['go'], 'beginner', 6, true),
  ('dev-java-learn', 'Learn Java', 'Oracle (dev.java)', 'https://dev.java/learn/', 'Official Java tutorials from the language basics to collections, streams and records.', 'resource', ARRAY['java'], 'beginner', 20, true),
  ('rust-book', 'The Rust Programming Language', 'Rust', 'https://doc.rust-lang.org/book/', 'The official Rust book: ownership, borrowing, traits, error handling and concurrency.', 'resource', ARRAY['rust'], 'intermediate', 30, true),
  ('vue-tutorial', 'Vue.js Tutorial', 'Vue.js', 'https://vuejs.org/tutorial/', 'The official interactive Vue tutorial covering reactivity, components and templates.', 'course', ARRAY['vue','javascript'], 'beginner', 3, true),
  ('angular-tutorials', 'Angular Tutorials', 'Angular', 'https://angular.dev/tutorials', 'Official hands-on tutorials for building Angular apps with components, signals and routing.', 'course', ARRAY['angular','typescript'], 'beginner', 4, true),
  ('system-design-primer', 'The System Design Primer', 'Donne Martin', 'https://github.com/donnemartin/system-design-primer', 'Learn how to design large-scale systems: caching, load balancing, databases and trade-offs.', 'resource', ARRAY['system design'], 'advanced', 30, true),
  ('neetcode-roadmap', 'NeetCode Roadmap', 'NeetCode', 'https://neetcode.io/roadmap', 'A structured path through the data structures and algorithms problems asked in interviews.', 'course', ARRAY['algorithms','data structures','python'], 'intermediate', 60, true);
