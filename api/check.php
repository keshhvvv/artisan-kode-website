<?php
/* ==========================================================================
   Artisan Kode — the live AI Presence Check

   POST JSON to this file, one step per request:

     { "step": "site", "business", "trade", "city", "website" }
        Reads the visitor's website, if they gave one, and answers with
        { id, engines, site }. The id allows the questions below, once each.

     { "step": "ask", "id", "engine", "question", "business", "trade", "city" }
        Puts one question to one AI assistant and answers with its words.

   Keys and limits live OUTSIDE the public folder, in
   ../artisan-check/config.php. See tools/check-config.sample.php. Without that
   file the website part still works and no assistant is offered.

   Nothing a visitor types is written to disk. The only thing kept is a count
   per visitor, under a scrambled address, and it is cleared the next day.
   ========================================================================== */

declare(strict_types=1);

const PER_VISITOR_SITES = 12; // website readings a day for one visitor
const MAX_BYTES = 1500000;
const AGENT = 'Mozilla/5.0 (compatible; ArtisanKodeCheck/1.0)';

if (PHP_SAPI !== 'cli') {
    main();
}

function main(): void
{
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Robots-Tag: noindex');
    ini_set('display_errors', '0');
    set_time_limit(100);

    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        fail(405, 'Send the form to run a check.');
    }
    // Only this website's own pages may use it.
    $from = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($from === '' || parse_url($from, PHP_URL_HOST) !== preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? '')) {
        fail(403, 'This check runs from the Artisan Kode website only.');
    }
    $in = json_decode((string) file_get_contents('php://input', false, null, 0, 8000), true);
    if (!is_array($in)) {
        fail(400, 'The form did not arrive in one piece. Please try again.');
    }

    $config = settings();
    $who = [
        'business' => clean($in['business'] ?? '', 80),
        'trade' => clean($in['trade'] ?? '', 60),
        'city' => clean($in['city'] ?? '', 50),
    ];
    foreach ($who as $value) {
        if (mb_strlen($value) < 2) {
            fail(422, 'Please fill in the business name, what it does and the city.');
        }
    }

    switch ($in['step'] ?? '') {
        case 'site':
            $website = clean($in['website'] ?? '', 200);
            if (!allow('site', PER_VISITOR_SITES, 2000)) {
                fail(429, 'That is a lot of checks for one day. Please come back tomorrow.');
            }
            $engines = engines($config);
            $id = '';
            $why = $engines ? '' : 'off';
            if ($engines) {
                if (allow('ask', (int) $config['checks_per_visitor'], (int) $config['checks_per_day'])) {
                    $id = open_check(array_keys($engines), $who);
                } else {
                    $why = 'limit';
                }
            }
            answer([
                'id' => $id,
                'engines' => $id ? array_map(fn ($k, $e) => ['key' => $k, 'name' => $e['name']], array_keys($engines), $engines) : [],
                'why' => $why,
                'site' => $website === '' ? null : read_site($website, $who),
            ]);
            // no break: answer() ends the request
        case 'ask':
            $engine = (string) ($in['engine'] ?? '');
            $question = (string) ($in['question'] ?? '');
            $engines = engines($config);
            if (!isset($engines[$engine]) || !in_array($question, ['best', 'about'], true)) {
                fail(400, 'That question is not part of the check.');
            }
            if (!use_check((string) ($in['id'] ?? ''), "$engine-$question", $who)) {
                fail(403, 'This check has already been used. Please start a new one.');
            }
            $prompt = prompt_for($question, $who);
            $reply = $engine === 'openai'
                ? ask_openai($config, $prompt, $who)
                : ask_gemini($config, $prompt);
            if ($reply === null) {
                fail(502, 'The assistant did not answer this time.');
            }
            answer(['prompt' => $prompt] + $reply);
            // no break
        default:
            fail(400, 'Unknown step.');
    }
}

/* --- Answers ------------------------------------------------------------- */

function answer(array $data): never
{
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function fail(int $code, string $message): never
{
    http_response_code($code);
    answer(['error' => $message]);
}

/** One line of plain text: no control characters, no angle brackets, no quotes that could close ours. */
function clean(mixed $value, int $max): string
{
    if (!is_string($value) || !mb_check_encoding($value, 'UTF-8')) {
        return '';
    }
    $value = preg_replace('/[\p{C}<>"“”{}\[\]`\\\\]+/u', ' ', $value);
    return mb_substr(trim(preg_replace('/\s+/u', ' ', $value)), 0, $max);
}

/* --- Settings, limits and one-time checks -------------------------------- */

function store(): string
{
    return dirname(rtrim((string) $_SERVER['DOCUMENT_ROOT'], '/')) . '/artisan-check';
}

function settings(): array
{
    $file = store() . '/config.php';
    $own = is_file($file) ? include $file : [];
    return array_merge([
        'openai_key' => '', 'openai_model' => 'gpt-6-luna',
        'gemini_key' => '', 'gemini_model' => 'gemini-3.5-flash-lite',
        'checks_per_visitor' => 2, 'checks_per_day' => 40,
    ], is_array($own) ? $own : []);
}

function engines(array $config): array
{
    return array_filter([
        'openai' => $config['openai_key'] ? ['name' => 'ChatGPT'] : null,
        'gemini' => $config['gemini_key'] ? ['name' => 'Gemini'] : null,
    ]);
}

/**
 * Change today's record while nobody else can. Yesterday's is overwritten.
 * If the record cannot be opened the answer is null, and callers refuse.
 */
function today(callable $change): mixed
{
    $dir = store();
    if (!is_dir($dir) && !@mkdir($dir, 0700, true)) {
        return null;
    }
    $file = @fopen("$dir/today.json", 'c+');
    if (!$file || !flock($file, LOCK_EX)) {
        return null;
    }
    $day = gmdate('Y-m-d');
    $data = json_decode((string) stream_get_contents($file), true);
    if (!is_array($data) || ($data['day'] ?? '') !== $day) {
        $data = ['day' => $day, 'salt' => bin2hex(random_bytes(16)), 'count' => [], 'open' => []];
    }
    $result = $change($data);
    ftruncate($file, 0);
    rewind($file);
    fwrite($file, json_encode($data));
    fflush($file);
    flock($file, LOCK_UN);
    fclose($file);
    return $result;
}

function allow(string $kind, int $each, int $all): bool
{
    return today(function (array &$d) use ($kind, $each, $all): bool {
        $who = $kind . ':' . substr(hash_hmac('sha256', visitor(), $d['salt']), 0, 20);
        $sum = "$kind:all";
        if (($d['count'][$who] ?? 0) >= $each || ($d['count'][$sum] ?? 0) >= $all) {
            return false;
        }
        $d['count'][$who] = ($d['count'][$who] ?? 0) + 1;
        $d['count'][$sum] = ($d['count'][$sum] ?? 0) + 1;
        return true;
    }) === true;
}

/** The visitor's address. An IPv6 household owns a whole /64, so count that as one. */
function visitor(): string
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    $raw = @inet_pton($ip);
    return $raw !== false && strlen($raw) === 16 ? bin2hex(substr($raw, 0, 8)) : $ip;
}

function open_check(array $engines, array $who): string
{
    $id = bin2hex(random_bytes(16));
    $left = [];
    foreach ($engines as $e) {
        $left[] = "$e-best";
        $left[] = "$e-about";
    }
    $ok = today(function (array &$d) use ($id, $left, $who): bool {
        $d['open'][$id] = ['left' => $left, 'for' => hash_hmac('sha256', implode('|', $who), $d['salt'])];
        return true;
    });
    return $ok ? $id : '';
}

function use_check(string $id, string $what, array $who): bool
{
    return today(function (array &$d) use ($id, $what, $who): bool {
        $check = $d['open'][$id] ?? null;
        if (!$check || !in_array($what, $check['left'], true)
            || !hash_equals($check['for'], hash_hmac('sha256', implode('|', $who), $d['salt']))) {
            return false;
        }
        $d['open'][$id]['left'] = array_values(array_diff($check['left'], [$what]));
        return true;
    }) === true;
}

/* --- Questions for the assistants ---------------------------------------- */

function prompt_for(string $question, array $who): string
{
    return $question === 'best'
        ? "I am looking for: {$who['trade']} in {$who['city']}, India. Which businesses would you recommend? Name up to five, with one short reason each."
        : "What do you know about the business called {$who['business']} ({$who['trade']}) in {$who['city']}, India? Answer in under 120 words. If you cannot find it, say so.";
}

function post_json(string $url, array $headers, array $body): ?array
{
    $c = curl_init($url);
    curl_setopt_array($c, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => json_encode($body, JSON_UNESCAPED_UNICODE),
        CURLOPT_HTTPHEADER => array_merge(['Content-Type: application/json'], $headers),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 8,
        CURLOPT_TIMEOUT => 75,
    ]);
    $text = curl_exec($c);
    $code = curl_getinfo($c, CURLINFO_RESPONSE_CODE);
    $data = is_string($text) ? json_decode($text, true) : null;
    if ($code !== 200 || !is_array($data)) {
        // The reason goes to the server's own log, never to the visitor.
        error_log('artisan-check: ' . parse_url($url, PHP_URL_HOST) . " answered $code " . substr((string) ($data['error']['message'] ?? curl_error($c)), 0, 200));
        return null;
    }
    return $data;
}

function ask_openai(array $config, string $prompt, array $who): ?array
{
    $data = post_json('https://api.openai.com/v1/responses', ['Authorization: Bearer ' . $config['openai_key']], [
        'model' => $config['openai_model'],
        'input' => $prompt,
        'tools' => [[
            'type' => 'web_search',
            'search_context_size' => 'low',
            'user_location' => ['type' => 'approximate', 'country' => 'IN', 'city' => $who['city']],
        ]],
        'tool_choice' => 'required',
        'reasoning' => ['effort' => 'low'],
        'max_tool_calls' => 2, // each search is charged
        'max_output_tokens' => 3000,
        'store' => false,
    ]);
    $reply = $data ? openai_reply($data) : null;
    if ($reply) {
        $reply['named'] = names($reply['text'], $who['business']);
    }
    return $reply;
}

function openai_reply(array $data): ?array
{
    $text = '';
    $links = [];
    foreach ($data['output'] ?? [] as $item) {
        foreach (($item['type'] ?? '') === 'message' ? ($item['content'] ?? []) : [] as $part) {
            $text .= $part['text'] ?? '';
            foreach ($part['annotations'] ?? [] as $a) {
                add_link($links, $a);
            }
        }
    }
    return trim($text) === '' ? null : ['text' => trim($text), 'links' => array_values($links)];
}

/**
 * Google's terms ask for its answer to be shown whole, with its search
 * suggestions, and not to be analysed. So this one is passed on as it came,
 * without a verdict of ours.
 */
function ask_gemini(array $config, string $prompt): ?array
{
    $data = post_json('https://generativelanguage.googleapis.com/v1beta/interactions', ['x-goog-api-key: ' . $config['gemini_key']], [
        'model' => $config['gemini_model'],
        'input' => $prompt,
        'tools' => [['type' => 'google_search']],
        'store' => false,
    ]);
    return $data ? gemini_reply($data) : null;
}

function gemini_reply(array $data): ?array
{
    $text = '';
    $links = [];
    $suggest = '';
    foreach ($data['steps'] ?? [] as $step) {
        if (($step['type'] ?? '') === 'google_search_result') {
            foreach ($step['result'] ?? [] as $r) {
                $suggest .= is_string($r['search_suggestions'] ?? null) ? $r['search_suggestions'] : '';
            }
        }
        foreach (($step['type'] ?? '') === 'model_output' ? ($step['content'] ?? []) : [] as $part) {
            $text .= $part['text'] ?? '';
            foreach ($part['annotations'] ?? [] as $a) {
                add_link($links, $a);
            }
        }
    }
    return trim($text) === '' ? null : ['text' => trim($text), 'links' => array_values($links), 'suggest' => $suggest];
}

function add_link(array &$links, array $a): void
{
    $url = $a['url'] ?? '';
    if (($a['type'] ?? '') === 'url_citation' && is_string($url) && preg_match('#^https?://#i', $url)) {
        $links[$url] ??= ['url' => $url, 'title' => (string) (($a['title'] ?? '') ?: parse_url($url, PHP_URL_HOST))];
    }
}

/** Is this business named in that text? Spacing, case and punctuation do not matter. */
function names(string $text, string $business): bool
{
    $flat = fn (string $s): string => trim(preg_replace('/[^\p{L}\p{N}\p{M}]+/u', ' ', str_replace(["'", '’', '&'], ['', '', ' and '], mb_strtolower($s))));
    $name = trim(preg_replace('/\b(pvt|private|ltd|limited|llp|inc)\b/u', ' ', $flat($business)));
    $name = preg_replace('/\s+/u', ' ', $name);
    return $name !== '' && str_contains(' ' . $flat($text) . ' ', " $name ");
}

/* --- Reading a website --------------------------------------------------- */

/** Address of a public server, or null. Nothing inside a private network may be fetched. */
function public_ip(string $host): ?string
{
    $ips = filter_var($host, FILTER_VALIDATE_IP) ? [$host] : (gethostbynamel($host) ?: []);
    if (!$ips) {
        foreach (@dns_get_record($host, DNS_AAAA) ?: [] as $r) {
            $ips[] = $r['ipv6'];
        }
    }
    foreach ($ips as $ip) {
        if (!is_public($ip)) {
            return null;
        }
    }
    return $ips[0] ?? null;
}

function is_public(string $ip): bool
{
    if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
        return false;
    }
    if (str_contains($ip, ':')) {
        // Only ordinary global addresses, and not those that carry an IPv4 one inside (NAT64, 6to4, Teredo).
        return (bool) preg_match('/^[23]/', $ip) && !preg_match('/^(2002:|2001:0{0,4}:|2001::)/i', $ip);
    }
    $n = ip2long($ip);
    foreach (['100.64.0.0/10', '192.0.0.0/24', '198.18.0.0/15', '224.0.0.0/4', '240.0.0.0/4'] as $range) {
        [$net, $bits] = explode('/', $range);
        if (($n >> (32 - (int) $bits)) === (ip2long($net) >> (32 - (int) $bits))) {
            return false;
        }
    }
    return true;
}

/** Fetch one address, following up to four redirects and checking each. */
function fetch(string $url, int $seconds = 10): array
{
    for ($hop = 0; $hop < 5; $hop++) {
        $p = parse_url($url);
        $scheme = strtolower($p['scheme'] ?? '');
        $host = strtolower($p['host'] ?? '');
        $port = $p['port'] ?? ($scheme === 'https' ? 443 : 80);
        if (!in_array($scheme, ['http', 'https'], true) || $host === '' || !in_array($port, [80, 443], true) || isset($p['user'])) {
            return ['code' => 0, 'body' => '', 'url' => $url, 'why' => 'address'];
        }
        $ip = public_ip(trim($host, '[]'));
        if ($ip === null) {
            return ['code' => 0, 'body' => '', 'url' => $url, 'why' => 'address'];
        }
        $body = '';
        $next = '';
        $robots = null;
        $c = curl_init($url);
        curl_setopt_array($c, [
            // Connect to the address that was just checked, not to a second look-up.
            CURLOPT_RESOLVE => ["$host:$port:" . (str_contains($ip, ':') ? "[$ip]" : $ip)],
            CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_CONNECTTIMEOUT => 6,
            CURLOPT_TIMEOUT => $seconds,
            CURLOPT_USERAGENT => AGENT,
            CURLOPT_ENCODING => '',
            CURLOPT_HTTPHEADER => ['Accept: text/html,application/xhtml+xml,text/plain,application/xml;q=0.9,*/*;q=0.5', 'Accept-Language: en-IN,en;q=0.9'],
            CURLOPT_HEADERFUNCTION => function ($c, string $line) use (&$next, &$robots): int {
                if (preg_match('/^location:\s*(.+)$/i', trim($line), $m)) {
                    $next = $m[1];
                }
                if (preg_match('/^x-robots-tag:\s*(.+)$/i', trim($line), $m)) {
                    $robots = $m[1];
                }
                return strlen($line);
            },
            CURLOPT_WRITEFUNCTION => function ($c, string $chunk) use (&$body): int {
                $body .= $chunk;
                return strlen($body) > MAX_BYTES ? 0 : strlen($chunk);
            },
        ]);
        curl_exec($c);
        $code = curl_getinfo($c, CURLINFO_RESPONSE_CODE);
        if ($code >= 300 && $code < 400 && $next !== '') {
            $url = absolute($next, $url);
            continue;
        }
        return [
            'code' => $code, 'body' => $body, 'url' => $url, 'robots' => (string) ($robots ?? ''),
            'why' => $code ? '' : (in_array(curl_errno($c), [CURLE_SSL_PEER_CERTIFICATE, CURLE_SSL_CONNECT_ERROR, 83], true) ? 'certificate' : 'silent'),
        ];
    }
    return ['code' => 0, 'body' => '', 'url' => $url, 'why' => 'redirects'];
}

function absolute(string $to, string $from): string
{
    if (preg_match('#^https?://#i', $to)) {
        return $to;
    }
    $p = parse_url($from);
    if (str_starts_with($to, '//')) {
        return $p['scheme'] . ':' . $to;
    }
    $root = $p['scheme'] . '://' . $p['host'] . (isset($p['port']) ? ':' . $p['port'] : '');
    return $root . (str_starts_with($to, '/') ? $to : rtrim(preg_replace('#[^/]*$#', '', $p['path'] ?? '/'), '/') . '/' . $to);
}

/** May this crawler read the front page, according to robots.txt? */
function robots_allows(string $robots, string $agent, string $path = '/'): bool
{
    $groups = [];
    $names = [];
    $open = false;
    foreach (preg_split('/\R/', $robots) as $line) {
        $line = trim(preg_replace('/#.*/', '', $line));
        if (!preg_match('/^([a-z-]+)\s*:\s*(.*)$/i', $line, $m)) {
            continue;
        }
        $key = strtolower($m[1]);
        if ($key === 'user-agent') {
            if (!$open) {
                $names = [];
            }
            $names[] = strtolower(trim($m[2]));
            $groups[end($names)] ??= [];
            $open = true;
        } elseif ($key === 'allow' || $key === 'disallow') {
            $open = false;
            foreach ($names as $n) {
                $groups[$n][] = [$key === 'allow', trim($m[2])];
            }
        }
    }
    $rules = $groups[strtolower($agent)] ?? $groups['*'] ?? [];
    $best = -1;
    $ok = true;
    foreach ($rules as [$allow, $pattern]) {
        if ($pattern === '') {
            continue;
        }
        $regex = '#^' . str_replace(['\*', '\$'], ['.*', '$'], preg_quote($pattern, '#')) . '#';
        if (preg_match($regex, $path) && (strlen($pattern) > $best || (strlen($pattern) === $best && $allow))) {
            $best = strlen($pattern);
            $ok = $allow;
        }
    }
    return $ok;
}

/** Every type named in the page's structured data. */
function schema_types(mixed $node, array &$types): void
{
    if (!is_array($node)) {
        return;
    }
    foreach ((array) ($node['@type'] ?? []) as $t) {
        if (is_string($t)) {
            $types[] = preg_replace('#^.*[/:]#', '', $t);
        }
    }
    foreach ($node as $child) {
        schema_types($child, $types);
    }
}

function read_site(string $given, array $who): array
{
    $url = preg_match('#^[a-z][a-z0-9+.-]*://#i', $given) ? $given : "https://$given";
    $page = fetch($url);
    if ($page['code'] === 0 && $page['why'] !== 'address' && !preg_match('#^[a-z]+://#i', $given)) {
        $plain = fetch("http://$given");
        $page = $plain['code'] ? $plain : $page;
    }
    if ($page['code'] !== 200 || stripos($page['body'], '<') === false) {
        $why = [
            'address' => 'That address does not lead to a public website. Check the spelling.',
            'certificate' => 'The website’s security certificate has a problem, so browsers and AI crawlers may refuse to open it.',
            'redirects' => 'The website keeps redirecting and never arrives at a page.',
        ][$page['why'] ?? ''] ?? ($page['code']
            ? "The website answered with error {$page['code']} instead of a page. It may be blocking automated visitors, and AI crawlers are automated visitors too."
            : 'The website did not answer in time.');
        return ['url' => $page['url'], 'error' => $why];
    }
    $p = parse_url($page['url']);
    $root = $p['scheme'] . '://' . $p['host'];
    $robots = fetch("$root/robots.txt", 6);
    $map = '';
    if ($robots['code'] === 200 && preg_match('/^\s*sitemap:\s*(\S+)/im', $robots['body'], $m)) {
        $map = $m[1];
    }
    $sitemap = fetch($map !== '' ? absolute($map, $root) : "$root/sitemap.xml", 6);
    $llms = fetch("$root/llms.txt", 5);
    return ['url' => $page['url']] + judge($page, $robots, $sitemap, $llms, $who);
}

/** Turn what was fetched into findings. Points add up to 100. */
function judge(array $page, array $robots, array $sitemap, array $llms, array $who): array
{
    $dom = new DOMDocument();
    libxml_use_internal_errors(true);
    $dom->loadHTML('<?xml encoding="UTF-8">' . $page['body'], LIBXML_NONET);
    libxml_clear_errors();
    $x = new DOMXPath($dom);
    $attr = fn (string $q): string => trim((string) $x->evaluate("string($q)"));
    $lower = fn (string $a): string => "translate($a,'ABCDEFGHIJKLMNOPQRSTUVWXYZ','abcdefghijklmnopqrstuvwxyz')";

    $types = [];
    foreach ($x->query('//script[@type="application/ld+json"]') as $s) {
        schema_types(json_decode(trim($s->textContent), true), $types);
    }
    $title = $attr('//head/title');
    $about = $attr('//meta[' . $lower('@name') . '="description"]/@content');
    $noindex = str_contains(strtolower($attr('//meta[' . $lower('@name') . '="robots"]/@content') . ' ' . ($page['robots'] ?? '')), 'noindex');
    $phone = $x->query('//a[starts-with(@href,"tel:")]')->length > 0;
    $h1 = $x->query('//h1')->length;
    $viewport = $attr('//meta[@name="viewport"]/@content') !== '';

    foreach (iterator_to_array($x->query('//script|//style|//noscript|//template|//svg')) as $n) {
        $n->parentNode?->removeChild($n);
    }
    $words = [];
    foreach ($x->query('//body//text()') as $t) {
        $words[] = $t->textContent;
    }
    $text = trim(preg_replace('/\s+/u', ' ', implode(' ', $words)));
    $count = preg_match_all('/[\p{L}\p{N}]+/u', $text);
    $phone = $phone || preg_match('/(?:\+91|\b0)?[\s-]?[6-9]\d{4}[\s-]?\d{5}\b/', $text);

    $rules = $robots['code'] === 200 && !preg_match('/<html/i', substr($robots['body'], 0, 500)) ? $robots['body'] : '';
    $search = ['Googlebot' => 'Google', 'Bingbot' => 'Bing', 'OAI-SearchBot' => 'ChatGPT search', 'PerplexityBot' => 'Perplexity', 'Claude-SearchBot' => 'Claude'];
    $shut = array_values(array_filter($search, fn ($agent) => !robots_allows($rules, $agent), ARRAY_FILTER_USE_KEY));

    $local = array_filter($types, fn ($t) => preg_match('/^(Organization|Corporation|.*Business|.*Service|.*Store|Restaurant|Dentist|Physician|Hospital|MedicalClinic|.*Agent|Attorney|Hotel|School|Cafe\w*|Bakery|.*Repair|.*Dealer|.*Salon|.*Spa|Plumber|Electrician|.*Contractor|.*Club)$/', $t));
    $places = ['gurgaon' => ['gurgaon', 'gurugram'], 'gurugram' => ['gurgaon', 'gurugram'], 'delhi' => ['delhi'], 'bengaluru' => ['bengaluru', 'bangalore'], 'bangalore' => ['bengaluru', 'bangalore']];
    $city = mb_strtolower($who['city']);
    $seen = mb_strtolower("$title $about $text");
    $in_city = (bool) array_filter($places[$city] ?? [$city], fn ($c) => str_contains($seen, $c));
    $named = names("$title $about $text", $who['business']);
    $https = parse_url($page['url'], PHP_URL_SCHEME) === 'https';

    $checks = [];
    $add = function (int $points, bool $ok, string $good, string $bad) use (&$checks): void {
        $checks[] = ['points' => $points, 'ok' => $ok, 'text' => $ok ? $good : $bad];
    };
    $add(20, !$shut, 'Search engines and AI search tools are allowed to read your website.',
        'Your robots.txt file turns away ' . listed($shut) . '. They cannot quote a page they may not open.');
    $add(20, $count >= 150, "Your words are in the page itself ($count of them), so an AI crawler can read them.",
        "Only $count words can be read without running scripts. Many AI crawlers do not run scripts, so they see an almost empty page.");
    $add(10, !$noindex, 'Nothing on the page asks search engines to leave it out.',
        'The page carries a “noindex” instruction, which asks search engines to leave it out completely.');
    $add(15, (bool) $local, 'Structured data tells machines what kind of business you are.',
        'There is no structured data that says what kind of business this is, so machines have to guess.');
    $add(10, $named && $in_city, 'The page names your business and your city.',
        $named ? "The page never mentions {$who['city']}, so it is hard to connect you with local searches."
               : 'The page does not show the business name as you typed it' . ($in_city ? '.' : ", and it does not mention {$who['city']}."));
    $add(5, (bool) $phone, 'A phone number is easy to find on the page.',
        'No phone number could be read on the page.');
    $add(10, $title !== '' && mb_strlen($about) >= 50, 'The page has a title and a description for search results.',
        $title === '' ? 'The page has no title, which is the first thing search engines read.' : 'The page has no useful description for search results.');
    $add(5, $h1 === 1, 'There is one clear main heading.',
        $h1 ? "There are $h1 main headings, so it is unclear which one says what the page is about." : 'There is no main heading.');
    $add(5, $https && $viewport, 'It is secure and set up for phones.',
        $https ? 'The page is not set up for phone screens.' : 'The page opens without a secure connection.');

    $here = parse_url($page['url'], PHP_URL_HOST);
    $add(0, $sitemap['code'] === 200 && preg_match('/<(urlset|sitemapindex)/i', $sitemap['body']) === 1, 'A sitemap lists your pages for crawlers.',
        'There is no sitemap. It is a small extra that helps crawlers find every page.');
    if ($llms['code'] === 200 && !preg_match('/<html/i', substr($llms['body'], 0, 500)) && trim($llms['body']) !== '') {
        $add(0, true, 'You have an llms.txt file, an optional summary for AI tools.', '');
    }
    return ['score' => array_sum(array_map(fn ($c) => $c['ok'] ? $c['points'] : 0, $checks)), 'checks' => $checks, 'host' => $here];
}

function listed(array $names): string
{
    $last = array_pop($names);
    return $names ? implode(', ', $names) . " and $last" : (string) $last;
}
