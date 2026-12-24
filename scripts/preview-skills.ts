// Run the dashboard matcher locally without writing a market snapshot.
import { mentionsSkill } from '../supabase/functions/_shared/market-core.ts';
import { DEFAULT_MARKET_SKILLS, normalizeSkills } from '../supabase/functions/_shared/skills.ts';

const skills = normalizeSkills(Deno.args.length ? Deno.args : DEFAULT_MARKET_SKILLS);
const url = new URL('https://api.thejobsapi.com/v1/demo/jobs?limit=100');
const seen = new Set<number>();
const counts = skills.map(skill => ({ skill, inTitle: 0, descriptionOnly: 0 }));

while (true) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Sample request returned HTTP ${response.status}`);
  const page = await response.json();
  const before = seen.size;
  for (const job of page.jobs) {
    if (seen.has(job.id)) continue;
    seen.add(job.id);
    for (const row of counts) {
      if (mentionsSkill(job.title, row.skill)) row.inTitle++;
      else if (mentionsSkill(job.description_text ?? '', row.skill)) row.descriptionOnly++;
    }
  }
  if (!page.next_cursor || seen.size >= page.sample.size) break;
  if (before === seen.size) throw new Error('No new jobs on the next sample page');
  url.searchParams.set('cursor', page.next_cursor);
}

console.log(`Skill mentions in ${seen.size} US sample postings`);
console.table(counts);
