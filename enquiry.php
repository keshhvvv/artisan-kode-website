<?php
/* The two forms send here (address: /enquiry). It checks an enquiry, saves it and
   sends the inbox a short note. */

require __DIR__ . '/inc/inbox.php';

function reply(int $status, string $error = ''): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($error === '' ? ['ok' => true] : ['ok' => false, 'error' => $error]);
    exit;
}

// Longest accepted length of each field; anything else that is sent is ignored.
const FIELDS = ['name' => 120, 'business' => 160, 'phone' => 40, 'email' => 200, 'city' => 160,
                'sector' => 160, 'website' => 300, 'package' => 60, 'message' => 4000];

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { header('Allow: POST'); reply(405, 'Please use the form.'); }
if (!from_here()) { reply(403, 'Please use the form on artisankode.com.'); }
if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 40000) { reply(413, 'That is too long to send. Please shorten your message.'); }
if (!empty($_POST['company_website'])) { reply(200); }   // only a bot fills this in

$in = [];
foreach (FIELDS as $f => $max) {
    $v = $_POST[$f] ?? ($f === 'message' ? ($_POST['notes'] ?? '') : '');
    if (!is_string($v) || !mb_check_encoding($v, 'UTF-8')) { reply(422, 'Something in the form could not be read.'); }
    $v = trim(preg_replace('/[^\P{C}\n]/u', '', str_replace(["\r\n", "\r"], "\n", $v)));
    if ($f !== 'message') { $v = str_replace("\n", ' ', $v); }
    if (mb_strlen($v) > $max) { reply(422, 'That is too long to send. Please shorten it.'); }
    $in[$f] = $v;
}
$form = ($_POST['form'] ?? '') === 'check' ? 'check' : 'contact';

if ($in['name'] === '') { reply(422, 'Please add your name.'); }
if (strlen(preg_replace('/\D/', '', $in['phone'])) < 7) { reply(422, 'Please check the phone number.'); }
if (!filter_var($in['email'], FILTER_VALIDATE_EMAIL)) { reply(422, 'Please check the email address.'); }
if ($form === 'check' && $in['business'] === '') { reply(422, 'Please add your business name.'); }
if ($form === 'contact' && $in['message'] === '') { reply(422, 'Please tell us what you need.'); }
if (empty($_POST['consent'])) { reply(422, 'Please tick the box so that we may contact you.'); }

try {
    if (hits('enquiry', 3600, visitor()) >= 20 || hits('enquiry', 86400) >= 300) {
        reply(429, 'Too many enquiries at the moment.');
    }
    hit('enquiry');
    // Pressing the button twice should not make two enquiries.
    $twin = run('SELECT 1 FROM enquiries WHERE email = ? AND message = ? AND form = ? AND at > ?', [$in['email'], $in['message'], $form, time() - 600])->fetchColumn();
    if (!$twin) {
        run('INSERT INTO enquiries (at, form, ' . implode(', ', array_keys($in)) . ') VALUES (?, ?' . str_repeat(', ?', count($in)) . ')',
            array_merge([time(), $form], array_values($in)));
        tell($form, $in['name'], $in['business']);
    }
} catch (Throwable $e) {
    error_log('enquiry not saved: ' . $e->getMessage());
    reply(500, 'We could not save that.');
}
reply(200);
