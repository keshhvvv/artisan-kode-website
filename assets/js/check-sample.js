/* An example result for previews, where there is no server to run the check.
   The business, the clinics and the answers are all made up. */

const who = { business: 'Example Dental Studio', trade: 'Dental clinic', city: 'Gurgaon', website: 'example.com' };
const wait = (ms) => new Promise((go) => setTimeout(go, ms));

const site = {
  host: 'example.com',
  score: 55,
  checks: [
    { points: 20, ok: true, text: 'Search engines and AI search tools are allowed to read your website.' },
    { points: 20, ok: false, text: 'Only 41 words can be read without running scripts. Many AI crawlers do not run scripts, so they see an almost empty page.' },
    { points: 10, ok: true, text: 'Nothing on the page asks search engines to leave it out.' },
    { points: 15, ok: false, text: 'There is no structured data that says what kind of business this is, so machines have to guess.' },
    { points: 10, ok: false, text: 'The page never mentions Gurgaon, so it is hard to connect you with local searches.' },
    { points: 5, ok: true, text: 'A phone number is easy to find on the page.' },
    { points: 10, ok: true, text: 'The page has a title and a description for search results.' },
    { points: 5, ok: true, text: 'There is one clear main heading.' },
    { points: 5, ok: true, text: 'It is secure and set up for phones.' },
    { points: 0, ok: false, text: 'There is no sitemap. It is a small extra that helps crawlers find every page.' },
  ],
};

const best = 'I am looking for: Dental clinic in Gurgaon, India. Which businesses would you recommend? Name up to five, with one short reason each.';
const about = 'What do you know about the business called Example Dental Studio (Dental clinic) in Gurgaon, India? Answer in under 120 words. If you cannot find it, say so.';
const links = [{ url: 'https://example.com/', title: 'example.com' }];

const replies = {
  'openai-best': { prompt: best, named: false, links, text: '1. **Made-up Clinic One**: many recent reviews that mention short waits.\n2. **Made-up Clinic Two**: lists its treatments and prices clearly.\n3. **Made-up Clinic Three**: open on Sundays.' },
  'openai-about': { prompt: about, links, text: 'I found a website for Example Dental Studio, but it says very little. I could not confirm its address, opening hours or treatments.' },
  'gemini-best': { prompt: best, links, text: 'Three clinics come up often for this search:\n\n- **Made-up Clinic Two**\n- **Made-up Clinic Four**\n- **Made-up Clinic One**' },
  'gemini-about': { prompt: about, links, text: 'I could not find reliable information about a dental clinic with this name in Gurgaon.' },
};

async function call({ step, engine, question }) {
  if (step === 'site') { await wait(900); return { id: 'sample', engines: [{ key: 'openai', name: 'ChatGPT' }, { key: 'gemini', name: 'Gemini' }], why: '', site }; }
  await wait(900 + Math.random() * 1600);
  return replies[`${engine}-${question}`];
}

export const sample = { who, call };
