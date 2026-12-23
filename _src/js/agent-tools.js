/* Tools for an AI agent working in the visitor's browser (WebMCP).
 *
 * They do only what this site can do today: give the plans, the contact
 * details and the text of a page, and open a page. None of them books, sends
 * or stores anything. The facts come from /agents/facts.json, which build.ps1
 * writes from the same table as the pages.
 *
 * Browsers without WebMCP skip all of this. The API has moved twice, so each
 * home it has had is tried. */
(function () {
  const homes = [document.modelContext, window.toolManager, navigator.modelContext]
    .filter((h, i, all) => h && typeof h.registerTool === 'function' && all.indexOf(h) === i);
  if (!homes.length) return;

  const PAGES = ['index', 'consulting', 'build', 'platform', 'how-it-works', 'pricing', 'ai-presence-check',
    'ai-presence', 'web-development', 'ai-search-optimisation', 'ai-automations', 'faq', 'contact', 'about', 'privacy', 'terms'];
  const root = new URL('../../', document.currentScript.src);

  let facts;
  const load = () => (facts = facts || fetch(new URL('agents/facts.json', root)).then((r) => {
    if (!r.ok) throw new Error('The facts could not be loaded');
    return r.json();
  }).catch((e) => { facts = null; throw e; }));
  const text = (value) => ({
    content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }],
  });
  const known = (page) => { if (!PAGES.includes(page)) throw new Error('Unknown page'); return page; };
  const pageInput = (description) => ({
    type: 'object',
    properties: { page: { type: 'string', enum: PAGES, description } },
    required: ['page'],
    additionalProperties: false,
  });

  const tools = [
    {
      name: 'get_plans_and_prices',
      title: 'Plans and prices',
      description: 'Every Artisan Kode plan with what it includes and its price before tax, plus the payment terms. There is one price list for businesses based in India (rupees) and one for businesses based anywhere else (US dollars).',
      inputSchema: {
        type: 'object',
        properties: {
          based_in: {
            type: 'string',
            enum: ['india', 'outside_india'],
            description: "Where the customer's business is based. Leave out to get both price lists.",
          },
        },
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true },
      async execute(input) {
        const { plans, terms, no_guarantee } = await load();
        const where = input && input.based_in;
        return text({
          plans: where ? plans.map((p) => ({ ...p, price: p.price[where] })) : plans, terms, no_guarantee,
        });
      },
    },
    {
      name: 'get_contact_details',
      title: 'Contact details',
      description: 'How to reach Artisan Kode: phone number, opening hours, contact person and where we are based, and how to book the free AI presence check. This tool does not book anything or send a message.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      async execute() { return text((await load()).contact); },
    },
    {
      name: 'read_page',
      title: 'Read a page',
      description: 'The full text of one page of the Artisan Kode website, as Markdown, without leaving the current page.',
      inputSchema: pageInput('The page to read. "index" is the home page.'),
      annotations: { readOnlyHint: true },
      async execute(input) {
        const r = await fetch(new URL(`md/${known(input.page)}.md`, root));
        if (!r.ok) throw new Error('That page could not be loaded');
        return text(await r.text());
      },
    },
    {
      name: 'open_page',
      title: 'Open a page',
      description: 'Take the visitor to another page of the Artisan Kode website in this tab.',
      inputSchema: pageInput('The page to open. "index" is the home page.'),
      async execute(input) {
        const url = new URL(known(input.page) === 'index' ? './' : `${input.page}.html`, root);
        setTimeout(() => { location.href = url; }, 50);   // answer first, then leave
        return text(`Opening ${url}`);
      },
    },
  ];

  homes.forEach((home) => tools.forEach((tool) => {
    // Two names for one registry refuse the second copy, which is fine.
    try { Promise.resolve(home.registerTool(tool)).catch(() => {}); } catch (_) { /* already there */ }
  }));
})();
