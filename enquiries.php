<?php
/*
 * The private page that shows enquiries (address: /enquiries).
 *
 * The owner chooses the password once, through a one-time link. Only its hash
 * is kept, in the database. SETUP holds the hash of the current one-time code:
 * it works once, until SETUP_UNTIL. For a forgotten password, put in the hash
 * of a new code and a new date (see WEBSITE.md).
 */

const SETUP = 'f77e818d6dd3d8e2a1ab7d2f133412a1d7e3cecf49d55010473224b425be43c3';
const SETUP_UNTIL = '2026-12-30';
const COOKIE = '__Host-inbox';

require __DIR__ . '/inc/inbox.php';

$nonce = base64_encode(random_bytes(12));
header("Content-Security-Policy: default-src 'none'; style-src 'nonce-$nonce'; script-src 'nonce-$nonce'; font-src 'self'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');
if (!in_array(host(), HOSTS, true)) { http_response_code(404); exit; }

function e(?string $s): string { return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function go(string $to = '/enquiries'): void { header("Location: $to", true, 303); exit; }

function sign_in(): void {
    $token = bin2hex(random_bytes(32));
    $until = time() + 14 * 86400;
    run('INSERT INTO sessions (id, until) VALUES (?, ?)', [hash('sha256', $token), $until]);
    setcookie(COOKIE, $token, ['expires' => $until, 'path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Lax']);
}

$token  = is_string($_COOKIE[COOKIE] ?? null) ? $_COOKIE[COOKIE] : '';
$inside = $token !== '' && run('SELECT 1 FROM sessions WHERE id = ? AND until > ?', [hash('sha256', $token), time()])->fetchColumn();
$csrf   = hash('sha256', 'form' . $token);
$hash   = setting('password');
$error  = '';
const STATES = ['new' => 'New', 'replied' => 'Replied', 'client' => 'Client'];

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    if (!from_here()) { http_response_code(403); exit('Please use the page itself.'); }
    $do = $_POST['do'] ?? '';
    $pass = is_string($_POST['password'] ?? null) ? $_POST['password'] : '';

    if ($do === 'setup' || $do === 'login') {
        if (hits('login', 900, visitor()) >= 8) {
            $error = 'Too many tries. Please wait 15 minutes.';
        } elseif ($do === 'setup') {
            $code = is_string($_POST['code'] ?? null) ? $_POST['code'] : '';
            if (!hash_equals(SETUP, hash('sha256', $code)) || setting('setup_used') === SETUP || time() > strtotime(SETUP_UNTIL . ' 23:59:59 UTC')) {
                hit('login'); $error = 'This link has been used or has run out. Ask for a new one.';
            } elseif (mb_strlen($pass) < 12) {
                $error = 'Please use at least 12 characters. Three or four unrelated words work well.';
            } elseif ($pass !== ($_POST['again'] ?? '')) {
                $error = 'The two passwords are not the same.';
            } else {
                setting('password', password_hash($pass, PASSWORD_DEFAULT));
                setting('setup_used', SETUP);
                run('DELETE FROM sessions');
                sign_in(); go();
            }
        } elseif ($hash && password_verify($pass, $hash)) {
            sign_in(); go();
        } else {
            hit('login'); $error = 'That password is not right.';
        }
    } else {
        if (!$inside) { go(); }
        if (!hash_equals($csrf, (string) ($_POST['csrf'] ?? ''))) { http_response_code(403); exit('Please reload the page and try again.'); }
        $id = (int) ($_POST['id'] ?? 0);
        if ($do === 'logout') { run('DELETE FROM sessions WHERE id = ?', [hash('sha256', $token)]); go(); }
        if ($do === 'delete') { run('DELETE FROM enquiries WHERE id = ?', [$id]); }
        if ($do === 'status' && isset(STATES[$_POST['status'] ?? ''])) { run('UPDATE enquiries SET status = ? WHERE id = ?', [$_POST['status'], $id]); }
        $back = $_POST['back'] ?? '';
        go('/enquiries' . (isset(STATES[$back]) ? "?show=$back" : ''));
    }
}

if ($inside && isset($_GET['download'])) {
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="enquiries.csv"');
    $out = fopen('php://output', 'w');
    fwrite($out, "\xEF\xBB\xBF");
    fputcsv($out, ['Received (India time)', 'Form', 'Status', 'Name', 'Business', 'Phone', 'Email', 'Where', 'What they do', 'Website', 'Interested in', 'Message'], ',', '"', '');
    foreach (run('SELECT * FROM enquiries ORDER BY id DESC') as $r) {
        $row = [when((int) $r['at']), $r['form'], $r['status'], $r['name'], $r['business'], $r['phone'], $r['email'], $r['city'], $r['sector'], $r['website'], $r['package'], $r['message']];
        // A cell that starts like a formula would run when the file is opened in Excel.
        fputcsv($out, array_map(fn($c) => preg_match('/^[=+\-@\t]/', (string) $c) ? "'" . $c : $c, $row), ',', '"', '');
    }
    exit;
}

function when(int $t): string { return (new DateTime("@$t"))->setTimezone(new DateTimeZone('Asia/Kolkata'))->format('D j M Y, g:i a'); }

$show = isset(STATES[$_GET['show'] ?? '']) ? $_GET['show'] : '';
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Enquiries | Artisan Kode</title>
<link rel="icon" href="/favicon.ico">
<style nonce="<?= $nonce ?>">
@font-face { font-family: Jost; src: url(/assets/fonts/jost-latin-wght-normal.woff2) format("woff2"); font-weight: 100 900; font-display: swap; }
@font-face { font-family: Inter; src: url(/assets/fonts/inter-latin-wght-normal.woff2) format("woff2"); font-weight: 100 900; font-display: swap; }
* { box-sizing: border-box; margin: 0; }
body { background: #06050B; color: #CFC8DA; font: 16px/1.6 Inter, system-ui, sans-serif; color-scheme: dark; }
main { width: min(100% - 2.5rem, 56rem); margin: 0 auto; padding: 1.5rem 0 5rem; }
header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 2.5rem; }
header img { display: block; height: 26px; width: auto; margin-left: -6px; }
h1 { font: 400 2.6rem/1.1 Jost, sans-serif; color: #FFF7E9; letter-spacing: -0.02em; }
h1 + p { margin-top: 0.8rem; }
h2 { font: 400 1.5rem/1.25 Jost, sans-serif; color: #FFF7E9; overflow-wrap: anywhere; }
a { color: #FFF7E9; text-underline-offset: 0.25em; }
button, input, select { font: inherit; color: inherit; }
button { background: none; border: 1px solid #4A4058; border-radius: 99px; padding: 0.5rem 1.1rem; min-height: 44px; cursor: pointer; }
button:hover { border-color: #FFF7E9; color: #FFF7E9; }
button.main { background: #FFF7E9; border-color: #FFF7E9; color: #06050B; font-weight: 550; }
:focus-visible { outline: 2px solid #F06BB0; outline-offset: 3px; }
form.door { display: grid; gap: 1.1rem; max-width: 24rem; margin-top: 1.5rem; }
label { display: grid; gap: 0.35rem; }
input { background: #120E1A; border: 1px solid #4A4058; border-radius: 0.6rem; padding: 0.7rem 0.9rem; width: 100%; }
select { background: #120E1A; border: 1px solid #4A4058; border-radius: 99px; padding: 0.5rem 1rem; min-height: 44px; }
.error { color: #FF9DB0; margin-top: 1rem; }
nav { display: flex; flex-wrap: wrap; gap: 0.4rem 1.4rem; margin: 1.2rem 0 2rem; align-items: center; }
nav a { padding: 0.5rem 0; text-decoration-color: #4A4058; }
nav a[aria-current] { text-decoration-color: #F06BB0; text-decoration-thickness: 2px; }
nav .end { margin-left: auto; }
article { border-top: 1px solid #2A2335; padding: 1.8rem 0; display: grid; gap: 0.9rem; }
.when { font-size: 0.9rem; color: #A79DB6; }
.reach { display: flex; flex-wrap: wrap; gap: 0.3rem 1.5rem; }
.reach a { padding: 0.4rem 0; overflow-wrap: anywhere; }
dl { display: grid; grid-template-columns: max-content 1fr; gap: 0.2rem 1.2rem; }
dt { color: #A79DB6; } dd { overflow-wrap: anywhere; }
.said { white-space: pre-wrap; overflow-wrap: anywhere; color: #EDE6F2; max-width: 65ch; }
.acts { display: flex; flex-wrap: wrap; gap: 0.7rem; }
.acts form { display: flex; gap: 0.5rem; }
</style>
</head>
<body>
<main>
<header>
  <a href="/" aria-label="Artisan Kode website"><img src="/assets/img/wordmark.svg" alt="artisan kode" width="136" height="26"></a>
  <?php if ($inside): ?><form method="post"><input type="hidden" name="csrf" value="<?= $csrf ?>"><button name="do" value="logout">Sign out</button></form><?php endif ?>
</header>
<?php if (!$inside): ?>
  <div id="login"<?= ($_POST['do'] ?? '') === 'setup' ? ' hidden' : '' ?>>
    <h1>Enquiries</h1>
    <?php if ($hash): ?>
    <form class="door" method="post">
      <label>Password <input type="password" name="password" required autocomplete="current-password"></label>
      <div><button class="main" name="do" value="login">Sign in</button></div>
    </form>
    <?php else: ?>
    <p>This page is not set up yet. Open the one-time link you were given to choose a password.</p>
    <?php endif ?>
  </div>
  <div id="setup"<?= ($_POST['do'] ?? '') === 'setup' ? '' : ' hidden' ?>>
    <h1>Choose your password</h1>
    <p>You will use it to open your enquiries. Use at least 12 characters and one you use nowhere else.</p>
    <form class="door" method="post">
      <input type="hidden" name="code" id="code" value="<?= e(is_string($_POST['code'] ?? null) ? $_POST['code'] : '') ?>">
      <label>New password <input type="password" name="password" required minlength="12" autocomplete="new-password"></label>
      <label>The same password again <input type="password" name="again" required minlength="12" autocomplete="new-password"></label>
      <div><button class="main" name="do" value="setup">Save and open</button></div>
    </form>
  </div>
  <?php if ($error !== ''): ?><p class="error" role="alert"><?= e($error) ?></p><?php endif ?>
  <script nonce="<?= $nonce ?>">
    // The one-time code sits after the # in the link, so it never reaches a server log.
    function open() {
      const m = location.hash.match(/^#setup=([\w-]{20,})$/);
      if (!m) return;
      document.getElementById('code').value = m[1];
      document.getElementById('login').hidden = true;
      document.getElementById('setup').hidden = false;
      history.replaceState(null, '', '/enquiries');
    }
    addEventListener('hashchange', open); open();
  </script>
<?php else:
  $count = array_column(run('SELECT status, COUNT(*) AS n FROM enquiries GROUP BY status')->fetchAll(), 'n', 'status');
  $rows = run('SELECT * FROM enquiries' . ($show ? ' WHERE status = ?' : '') . ' ORDER BY id DESC LIMIT 300', $show ? [$show] : [])->fetchAll();
?>
  <h1>Enquiries</h1>
  <nav aria-label="Show">
    <a href="/enquiries"<?= $show === '' ? ' aria-current="page"' : '' ?>>All (<?= array_sum($count) ?>)</a>
    <?php foreach (STATES as $k => $label): ?><a href="/enquiries?show=<?= $k ?>"<?= $show === $k ? ' aria-current="page"' : '' ?>><?= $label ?> (<?= (int) ($count[$k] ?? 0) ?>)</a>
    <?php endforeach ?>
    <a class="end" href="/enquiries?download=1">Download as a spreadsheet</a>
  </nav>
  <?php if (!$rows): ?><p><?= $show ? 'Nothing here.' : 'No enquiries yet. New ones appear here as soon as someone sends a form on the website.' ?></p><?php endif ?>
  <?php foreach ($rows as $r):
    $facts = array_filter(['Where' => $r['city'], 'What they do' => $r['sector'], 'Interested in' => ucfirst(str_replace('-', ' ', (string) $r['package'])), 'Website' => $r['website']]);
  ?>
  <article>
    <div>
      <h2><?= e($r['name'] . ($r['business'] ? ', ' . $r['business'] : '')) ?></h2>
      <p class="when"><?= $r['form'] === 'check' ? 'Free AI presence check' : 'Enquiry' ?>, <?= when((int) $r['at']) ?></p>
    </div>
    <div class="reach"><a href="tel:<?= e(preg_replace('/[^+0-9]/', '', $r['phone'])) ?>"><?= e($r['phone']) ?></a><a href="mailto:<?= e($r['email']) ?>"><?= e($r['email']) ?></a></div>
    <?php if ($facts): ?><dl><?php foreach ($facts as $k => $v): ?><dt><?= $k ?></dt><dd><?= e($v) ?></dd><?php endforeach ?></dl><?php endif ?>
    <?php if ($r['message']): ?><p class="said"><?= e($r['message']) ?></p><?php endif ?>
    <div class="acts">
      <form method="post">
        <input type="hidden" name="csrf" value="<?= $csrf ?>"><input type="hidden" name="id" value="<?= (int) $r['id'] ?>"><input type="hidden" name="back" value="<?= $show ?>">
        <select name="status" aria-label="Status of <?= e($r['name']) ?>"><?php foreach (STATES as $k => $label): ?><option value="<?= $k ?>"<?= $k === $r['status'] ? ' selected' : '' ?>><?= $label ?></option><?php endforeach ?></select>
        <button name="do" value="status">Save</button>
      </form>
      <form method="post" data-delete>
        <input type="hidden" name="csrf" value="<?= $csrf ?>"><input type="hidden" name="id" value="<?= (int) $r['id'] ?>"><input type="hidden" name="back" value="<?= $show ?>">
        <button name="do" value="delete">Delete</button>
      </form>
    </div>
  </article>
  <?php endforeach ?>
  <p class="when">Enquiries are deleted by themselves after twelve months, unless you mark them as Client.</p>
  <script nonce="<?= $nonce ?>">
    // Deleting asks once more, on the same button.
    document.querySelectorAll('[data-delete]').forEach((f) => f.addEventListener('submit', (e) => {
      const b = f.querySelector('button');
      if (b.dataset.sure) return;
      e.preventDefault(); b.dataset.sure = '1'; b.textContent = 'Delete for good?';
      setTimeout(() => { delete b.dataset.sure; b.textContent = 'Delete'; }, 5000);
    }));
  </script>
<?php endif ?>
</main>
</body>
</html>
