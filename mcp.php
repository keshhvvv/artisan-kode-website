<?php
/*
 * A small, read-only MCP server at /mcp, so that AI assistants can ask this
 * website for our plans, prices, contact details and pages.
 *
 * It holds no secrets, stores nothing, takes no enquiries and calls no other
 * service. Everything it says comes from agents/facts.json and md/, which
 * build.ps1 writes from the same source as the pages.
 *
 * Speaks MCP 2026-07-28 (every request on its own) and, for older clients, the
 * versions that begin with "initialize".
 */

const MODERN = '2026-07-28';
const LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26'];
const META   = 'io.modelcontextprotocol/';
const SERVER = ['name' => 'artisan-kode-website', 'title' => 'Artisan Kode', 'version' => '1.0.0'];

ini_set('display_errors', '0');

function header_value(string $name): ?string {
    $key = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
    return isset($_SERVER[$key]) ? trim($_SERVER[$key]) : null;
}

function send(int $status, ?array $body = null): void {
    http_response_code($status);
    header('Cache-Control: no-store');
    if ($body !== null) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($body, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    }
    exit;
}

function fail(int $status, $id, int $code, string $message, ?array $data = null): void {
    $error = ['code' => $code, 'message' => $message];
    if ($data !== null) { $error['data'] = $data; }
    $body = ['jsonrpc' => '2.0', 'error' => $error];
    if ($id !== null) { $body['id'] = $id; }
    send($status, $body);
}

/* --- What the tools know ---------------------------------------------------- */

function facts(): array {
    $f = json_decode((string) @file_get_contents(__DIR__ . '/agents/facts.json'), true);
    if (!is_array($f)) { throw new RuntimeException('facts.json is missing'); }
    return $f;
}

function tools(): array {
    $hints = ['readOnlyHint' => true, 'destructiveHint' => false, 'idempotentHint' => true, 'openWorldHint' => false];
    return [
        [
            'name' => 'get_plans_and_prices',
            'title' => 'Plans and prices',
            'description' => 'Every Artisan Kode plan with what it includes and its price before tax, plus the payment terms. There is one price list for businesses based in India (rupees) and one for businesses based anywhere else (US dollars).',
            'inputSchema' => [
                'type' => 'object',
                'properties' => ['based_in' => [
                    'type' => 'string',
                    'enum' => ['india', 'outside_india'],
                    'description' => 'Where the customer\'s business is based. Leave out to get both price lists.',
                ]],
                'additionalProperties' => false,
            ],
            'annotations' => $hints,
        ],
        [
            'name' => 'get_contact_details',
            'title' => 'Contact details',
            'description' => 'How to reach Artisan Kode: phone number, opening hours, contact person and where we are based, and how to book the free AI presence check. This tool does not book anything or send a message.',
            'inputSchema' => ['type' => 'object', 'properties' => new stdClass(), 'additionalProperties' => false],
            'annotations' => $hints,
        ],
        [
            'name' => 'read_page',
            'title' => 'Read a page',
            'description' => 'The full text of one page of the Artisan Kode website, as Markdown.',
            'inputSchema' => [
                'type' => 'object',
                'properties' => ['page' => [
                    'type' => 'string',
                    'enum' => array_column(facts()['pages'], 'id'),
                    'description' => 'The page to read. "index" is the home page.',
                ]],
                'required' => ['page'],
                'additionalProperties' => false,
            ],
            'annotations' => $hints,
        ],
    ];
}

/* Returns the text of the answer, or null when the arguments are not usable. */
function run_tool(string $name, array $args): ?string {
    $f = facts();
    $json = JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE;
    if ($name === 'get_plans_and_prices') {
        $where = $args['based_in'] ?? null;
        if (!in_array($where, [null, 'india', 'outside_india'], true)) { return null; }
        $plans = $f['plans'];
        if ($where !== null) {
            foreach ($plans as &$p) { $p['price'] = $p['price'][$where]; }
            unset($p);
        }
        return json_encode(['plans' => $plans, 'terms' => $f['terms'], 'no_guarantee' => $f['no_guarantee']], $json);
    }
    if ($name === 'get_contact_details') {
        return json_encode($f['contact'], $json);
    }
    $page = $args['page'] ?? null;
    if (!is_string($page) || !in_array($page, array_column($f['pages'], 'id'), true)) { return null; }
    $text = @file_get_contents(__DIR__ . "/md/$page.md");
    return $text === false ? null : $text;
}

/* --- The conversation ------------------------------------------------------- */

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Accept, MCP-Protocol-Version, Mcp-Method, Mcp-Name, Mcp-Session-Id');
header('X-Content-Type-Options: nosniff');

$verb = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($verb === 'OPTIONS') { send(204); }

// Everything here is public, so any real website may call it. A malformed or
// "null" origin is turned away, as the protocol asks.
$origin = header_value('Origin');
if ($origin !== null && !preg_match('~^https?://[a-z0-9.-]+(:\d+)?$|^\[?[a-z-]+-extension://[a-z0-9-]+$~i', $origin)) {
    fail(403, null, -32600, 'Origin not allowed');
}

if ($verb !== 'POST') {
    header('Allow: POST, OPTIONS');
    fail(405, null, -32600, 'This is an MCP endpoint. Send JSON-RPC requests with POST.');
}

$raw = (string) file_get_contents('php://input', false, null, 0, 65537);
if (strlen($raw) > 65536) { fail(413, null, -32600, 'Request too large'); }
$msg = json_decode($raw, true, 32);
if (json_last_error() !== JSON_ERROR_NONE) { fail(400, null, -32700, 'Parse error'); }
if (!is_array($msg) || ($msg['jsonrpc'] ?? null) !== '2.0' || !is_string($msg['method'] ?? null)) {
    fail(400, null, -32600, 'Expected one JSON-RPC 2.0 request');
}

$method = $msg['method'];
if (!array_key_exists('id', $msg)) { send(202); }   // a notification: nothing to answer
$id = $msg['id'];
if (!is_string($id) && !is_int($id)) { fail(400, null, -32600, 'The id must be a string or a whole number'); }
$params = $msg['params'] ?? [];
if (!is_array($params)) { fail(400, $id, -32602, 'params must be an object'); }

$asked  = $params['_meta'][META . 'protocolVersion'] ?? null;
$inHead = header_value('MCP-Protocol-Version');
$modern = $asked !== null || $method === 'server/discover'
    || ($inHead !== null && !in_array($inHead, LEGACY, true) && $method !== 'initialize');

if ($modern) {
    foreach ([$asked, $inHead] as $v) {
        if ($v !== null && $v !== MODERN) {
            fail(400, $id, -32022, 'Unsupported protocol version', ['supported' => array_merge([MODERN], LEGACY), 'requested' => $v]);
        }
    }
    if ($asked === null || $inHead === null) { fail(400, $id, -32020, 'Header mismatch: the protocol version must be in both the MCP-Protocol-Version header and _meta'); }
    if (header_value('Mcp-Method') !== $method) { fail(400, $id, -32020, 'Header mismatch: Mcp-Method does not match the body'); }
    if ($method === 'tools/call') {
        $n = (string) header_value('Mcp-Name');
        if (preg_match('~^=\?base64\?(.*)\?=$~', $n, $m)) { $n = (string) base64_decode($m[1], true); }
        if ($n === '' || $n !== ($params['name'] ?? null)) { fail(400, $id, -32020, 'Header mismatch: Mcp-Name does not match the body'); }
    }
}

function answer($id, array $result, bool $modern, bool $cacheable = false): void {
    if ($modern) {
        $result['resultType'] = 'complete';
        $result['_meta'] = [META . 'serverInfo' => SERVER];
        if ($cacheable) { $result['ttlMs'] = 3600000; $result['cacheScope'] = 'public'; }
    }
    send(200, ['jsonrpc' => '2.0', 'id' => $id, 'result' => $result ?: new stdClass()]);
}

$about = 'Read-only facts about Artisan Kode (also written ArtisanKode), a consultancy that helps businesses build their presence in the AI era. Not a Laravel or coding tool, and not connected with other companies that have similar names. Quote the price list for the country the customer\'s business is based in. Artisan Kode never promises that an AI assistant will name a client. Nothing can be booked or sent here: customers use the forms on the website or call the phone number.';
$can = ['tools' => new stdClass()];

try {
    if ($method === 'server/discover') {
        answer($id, ['supportedVersions' => array_merge([MODERN], LEGACY), 'capabilities' => $can, 'instructions' => $about], true, true);
    }
    if ($method === 'initialize' && !$modern) {
        $want = $params['protocolVersion'] ?? '';
        answer($id, [
            'protocolVersion' => in_array($want, LEGACY, true) ? $want : LEGACY[0],
            'capabilities' => $can, 'serverInfo' => SERVER, 'instructions' => $about,
        ], false);
    }
    if ($method === 'ping' && !$modern) { answer($id, [], false); }
    if ($method === 'tools/list') { answer($id, ['tools' => tools()], $modern, true); }
    if ($method === 'tools/call') {
        $name = $params['name'] ?? null;
        $args = $params['arguments'] ?? [];
        if (!in_array($name, array_column(tools(), 'name'), true)) { fail($modern ? 400 : 200, $id, -32602, 'Unknown tool'); }
        $text = is_array($args) ? run_tool($name, $args) : null;
        answer($id, [
            'content' => [['type' => 'text', 'text' => $text ?? 'Those arguments are not valid. See the tool\'s inputSchema.']],
            'isError' => $text === null,
        ], $modern);
    }
    fail($modern ? 404 : 200, $id, -32601, 'Method not found');
} catch (Throwable $e) {
    fail(500, $id, -32603, 'Internal error');
}
