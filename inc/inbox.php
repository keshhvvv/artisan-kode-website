<?php
/*
 * Where enquiries are kept. Shared by enquiry.php (the forms send here) and
 * enquiries.php (the private page that shows them).
 *
 * The database is one SQLite file in a folder NEXT TO public_html, so no web
 * address leads to it, a deploy never touches it, and there is no database
 * password to keep anywhere.
 */

const HOSTS = ['artisankode.com', '127.0.0.1', 'localhost'];
const KEEP_DAYS = 365;          // what the privacy notice promises
const INBOX = 'hello@artisankode.com';   // told when an enquiry arrives

ini_set('display_errors', '0');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');

function host(): string {
    return strtolower(preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? ''));
}

function db(): PDO {
    static $db = null;
    if ($db) { return $db; }
    $dir = dirname(__DIR__, 2) . '/enquiries-private';
    if (!is_dir($dir) && !mkdir($dir, 0700, true) && !is_dir($dir)) { throw new RuntimeException('no folder'); }
    $db = new PDO("sqlite:$dir/enquiries.sqlite", null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    @chmod("$dir/enquiries.sqlite", 0600);
    $db->exec('PRAGMA busy_timeout = 5000');
    $db->exec('PRAGMA secure_delete = ON');
    $db->exec("CREATE TABLE IF NOT EXISTS enquiries (
        id INTEGER PRIMARY KEY, at INTEGER NOT NULL, form TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new',
        name TEXT, business TEXT, phone TEXT, email TEXT, city TEXT, sector TEXT, website TEXT, package TEXT, message TEXT)");
    $db->exec('CREATE TABLE IF NOT EXISTS settings (name TEXT PRIMARY KEY, value TEXT NOT NULL)');
    $db->exec('CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, until INTEGER NOT NULL)');
    $db->exec('CREATE TABLE IF NOT EXISTS hits (kind TEXT NOT NULL, who TEXT NOT NULL, at INTEGER NOT NULL)');
    // Tidy up as we go: old enquiries that never became work, and day-old counters.
    run('DELETE FROM enquiries WHERE at < ? AND status <> ?', [time() - KEEP_DAYS * 86400, 'client']);
    run('DELETE FROM hits WHERE at < ?', [time() - 86400]);
    run('DELETE FROM sessions WHERE until < ?', [time()]);
    return $db;
}

function run(string $sql, array $values = []): PDOStatement {
    $q = db()->prepare($sql);
    $q->execute($values);
    return $q;
}

function setting(string $name, ?string $value = null): ?string {
    if ($value !== null) { run('REPLACE INTO settings (name, value) VALUES (?, ?)', [$name, $value]); return $value; }
    $v = run('SELECT value FROM settings WHERE name = ?', [$name])->fetchColumn();
    return $v === false ? null : $v;
}

/* The visitor's address is never stored, only a keyed scramble of it, for a day. */
function visitor(): string {
    $key = setting('key') ?? setting('key', bin2hex(random_bytes(32)));
    return substr(hash_hmac('sha256', $_SERVER['REMOTE_ADDR'] ?? '', $key), 0, 24);
}

function hits(string $kind, int $seconds, ?string $who = null): int {
    return (int) ($who === null
        ? run('SELECT COUNT(*) FROM hits WHERE kind = ? AND at > ?', [$kind, time() - $seconds])
        : run('SELECT COUNT(*) FROM hits WHERE kind = ? AND at > ? AND who = ?', [$kind, time() - $seconds, $who]))->fetchColumn();
}

function hit(string $kind): void {
    run('INSERT INTO hits (kind, who, at) VALUES (?, ?, ?)', [$kind, visitor(), time()]);
}

/*
 * Tells the inbox that an enquiry came in. The web server sends it, so no mailbox
 * password is needed. It names who wrote and leaves the rest on the private page,
 * where old enquiries delete themselves. A failure never loses the enquiry.
 */
function tell(string $form, string $name, string $business): void {
    $who = $business === '' ? $name : "$name, $business";
    $what = $form === 'check' ? 'Free check request' : 'New enquiry';
    $text = "$what from $who.\n\nRead it and reply within 24 hours:\nhttps://artisankode.com/enquiries\n";
    $sent = @mail(INBOX, mb_encode_mimeheader("$what: $who", 'UTF-8', 'B', "\r\n", 9), chunk_split(base64_encode($text)), [
        'From' => 'Artisan Kode website <' . INBOX . '>',
        'MIME-Version' => '1.0',
        'Content-Type' => 'text/plain; charset=UTF-8',
        'Content-Transfer-Encoding' => 'base64',
        'Auto-Submitted' => 'auto-generated',
    ], '-f' . INBOX);
    if (!$sent) { error_log('enquiry saved, but the alert email was not sent'); }
}

/* A request that changes something has to come from this website's own pages. */
function from_here(): bool {
    if (!in_array(host(), HOSTS, true)) { return false; }
    $site = $_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin';
    $origin = $_SERVER['HTTP_ORIGIN'] ?? null;
    return $site === 'same-origin' && ($origin === null || strtolower((string) parse_url($origin, PHP_URL_HOST)) === host());
}
