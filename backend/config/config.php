<?php
// ---- TIMEZONE ----
// Explicitly set so token expiry, order timestamps etc. are consistent
// regardless of the server's default PHP timezone (avoids "reset link
// expired instantly" bugs caused by PHP/MySQL timezone mismatches).
date_default_timezone_set('Asia/Kolkata');

// ---- DEBUG MODE ----
// Local testing (XAMPP) me true kar sakte ho taaki full error dikhe.
// LIVE / PRODUCTION site pe hamesha false hona chahiye — warna visitors ko
// server ka file path, DB structure waghera error screen me dikh sakta hai.
require_once __DIR__ . '/environment.php';
define('APP_DEBUG', filter_var(storeEnv('APP_DEBUG', 'false'), FILTER_VALIDATE_BOOLEAN));

// ---- ERROR HANDLING ----
// Errors ab screen pe nahi, ek log file me jaate hain.
$__logDir = __DIR__ . '/../logs';
if (!is_dir($__logDir)) { @mkdir($__logDir, 0755, true); }
ini_set('display_errors', APP_DEBUG ? '1' : '0');
ini_set('log_errors', '1');
ini_set('error_log', $__logDir . '/php-error.log');
error_reporting(E_ALL);

set_exception_handler(function($e) {
    error_log('Uncaught exception: ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
    http_response_code(500);
    if (APP_DEBUG) {
        echo '<pre>' . htmlspecialchars((string)$e) . '</pre>';
    } else {
        echo '<h2 style="font-family:sans-serif;padding:40px">Something went wrong. Please try again shortly.</h2>';
    }
    exit;
});

// ---- DATABASE (must stay hardcoded — needed to open the connection) ----
define('DB_HOST', storeEnv('DB_HOST'));
define('DB_NAME', storeEnv('DB_NAME'));
define('DB_USER', storeEnv('DB_USER'));
define('DB_PASS', storeEnv('DB_PASS'));

// ---- SESSION HARDENING ----
if (session_status() === PHP_SESSION_NONE) {
    $__isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || ($_SERVER['SERVER_PORT'] ?? '') == 443;
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'domain'   => '',
        'secure'   => $__isHttps,   // sirf HTTPS pe cookie bheji jaye
        'httponly' => true,         // JavaScript se cookie access nahi ho sakti
        'samesite' => 'Lax',        // CSRF ka ek aur layer
    ]);
    session_start();
}
try {
    $pdo = new PDO("mysql:host=".DB_HOST.";dbname=".DB_NAME.";charset=utf8mb4", DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    die('<h2 style="font-family:sans-serif;color:red;padding:40px">Database connection failed. config.php check karo.</h2>');
}

// ---- Environment defaults ----
// These are just the starting values. Everything below marked "admin-editable"
// can be changed for real from Admin -> Settings / Admin -> Gateways without
// touching this file — the values saved there always win over the defaults here.
$__defaults = [
    'site_name'         => storeEnv('SITE_NAME'),
    'site_url'          => storeEnv('SITE_URL'),
    'site_tagline'      => storeEnv('SITE_TAGLINE'),
    'tg_channel_url'    => storeEnv('TG_CHANNEL_URL'),
    'yt_channel_url'    => storeEnv('YT_CHANNEL_URL'),
    'ga4_id'            => storeEnv('GA4_ID'),   // e.g. G-XXXXXXXXXX
    'whatsapp_number'   => storeEnv('WHATSAPP_NUMBER'),
    'usdt_trc20_address'=> storeEnv('USDT_TRC20_ADDRESS'),
    'usdt_enabled'      => storeEnv('USDT_ENABLED'),
    'smtp_host'         => storeEnv('SMTP_HOST'),
    'smtp_user'         => storeEnv('SMTP_USER'),
    'smtp_pass'         => storeEnv('SMTP_PASS'),
    'smtp_port'         => (int)storeEnv('SMTP_PORT', '587'),
    'mail_from'         => storeEnv('MAIL_FROM'),
    'mail_from_name' => storeEnv('MAIL_FROM_NAME'),
   'tg_bot_token' => storeEnv('TG_BOT_TOKEN'),
'tg_chat_id'   => storeEnv('TG_CHAT_ID'),
];

// ---- Pull admin-saved overrides from the `settings` table (safe if table is empty/missing) ----
$__dbSettings = [];
try {
    foreach ($pdo->query("SELECT key_name, key_value FROM settings")->fetchAll() as $__row) {
        $__dbSettings[$__row['key_name']] = $__row['key_value'];
    }
} catch (Exception $e) { /* settings table not migrated yet — defaults above are used */ }

function __cfgval($key, $default, $dbSettings) {
    return (isset($dbSettings[$key]) && $dbSettings[$key] !== '') ? $dbSettings[$key] : $default;
}

// ---- Site identity (admin-editable: Admin -> Settings -> Site Info) ----
define('SITE_NAME',     __cfgval('site_name', $__defaults['site_name'], $__dbSettings));
define('SITE_URL', storeEnv('STORE_URL','http://127.0.0.1:3000'));
define('SITE_TAGLINE',  __cfgval('site_tagline', $__defaults['site_tagline'], $__dbSettings));

// Logo — upload your logo to assets/img/logo.png then set this, e.g. '/assets/img/logo.png'
// Leave empty to use the text logo (⚡ + SITE_NAME)
define('LOGO_URL', storeEnv('LOGO_URL'));

// Telegram (channel link is admin-editable; owner handle stays static branding)
define('TG_CHANNEL_URL',    __cfgval('tg_channel_url', $__defaults['tg_channel_url'], $__dbSettings));
define('YT_CHANNEL_URL',    __cfgval('yt_channel_url', $__defaults['yt_channel_url'], $__dbSettings));
define('GA4_ID',            __cfgval('ga4_id',         $__defaults['ga4_id'],         $__dbSettings));
define('OWNER_TG_USERNAME', storeEnv('OWNER_TG_USERNAME'));
define('OWNER_TG_URL',      storeEnv('OWNER_TG_URL'));

// Demo page (shown on /demo.php) — fill these in with your real demo details
// ⚠️ SECURITY: DEMO_URL/DEMO_ADMIN_URL should point to a SEPARATE sandbox
// install with throwaway data — never your real production site. This page
// publicly displays these credentials to anyone who visits /demo.php.
define('DEMO_URL',          storeEnv('DEMO_URL'));
define('DEMO_PROJECT_INFO', storeEnv('DEMO_PROJECT_INFO'));
define('DEMO_USER_URL',     storeEnv('DEMO_USER_URL'));
define('DEMO_USER_EMAIL',   storeEnv('DEMO_USER_EMAIL'));
define('DEMO_USER_PASS',    storeEnv('DEMO_USER_PASS'));
define('DEMO_ADMIN_URL',    storeEnv('DEMO_ADMIN_URL'));
define('DEMO_ADMIN_EMAIL',  storeEnv('DEMO_ADMIN_EMAIL'));
define('DEMO_ADMIN_PASS',   storeEnv('DEMO_ADMIN_PASS'));

// Payment gateway fallback constants — once you add gateways from
// Admin -> Gateways, those DB entries are used instead of these.
define('RAZORPAY_KEY_ID',     storeEnv('RAZORPAY_KEY_ID'));
define('RAZORPAY_KEY_SECRET', storeEnv('RAZORPAY_KEY_SECRET'));
define('UPI_ID',   storeEnv('UPI_ID'));
define('UPI_NAME', storeEnv('UPI_NAME'));

// Email (admin-editable: Admin -> Settings -> Email (SMTP))
define('MAIL_HOST',      __cfgval('smtp_host', $__defaults['smtp_host'], $__dbSettings));
define('MAIL_USER',      __cfgval('smtp_user', $__defaults['smtp_user'], $__dbSettings));
define('MAIL_PASS',      __cfgval('smtp_pass', $__defaults['smtp_pass'], $__dbSettings));
define('MAIL_PORT',      (int)__cfgval('smtp_port', $__defaults['smtp_port'], $__dbSettings));
define('MAIL_FROM',      __cfgval('mail_from', $__defaults['mail_from'], $__dbSettings));
define('MAIL_FROM_NAME', __cfgval('mail_from_name', $__defaults['mail_from_name'] ?: SITE_NAME, $__dbSettings));

// WhatsApp support number (admin-editable: Admin -> Settings -> Site Info)
define('WA_NUMBER', __cfgval('whatsapp_number', $__defaults['whatsapp_number'], $__dbSettings));

// USDT (TRC20) wallet address for crypto payments (admin-editable: Admin -> Settings -> Site Info)
define('USDT_TRC20_ADDRESS', __cfgval('usdt_trc20_address', $__defaults['usdt_trc20_address'], $__dbSettings));
define('USDT_ENABLED', __cfgval('usdt_enabled', $__defaults['usdt_enabled'], $__dbSettings) === '1');

// Telegram bot notifications (admin-editable: Admin -> Settings -> Telegram)
define('TG_BOT_TOKEN', __cfgval('tg_bot_token', $__defaults['tg_bot_token'], $__dbSettings));
define('TG_CHAT_ID',   __cfgval('tg_chat_id', $__defaults['tg_chat_id'], $__dbSettings));

define('DOWNLOAD_TOKEN_SECRET', storeEnv('DOWNLOAD_TOKEN_SECRET'));
if (DOWNLOAD_TOKEN_SECRET === '') { throw new RuntimeException('Set DOWNLOAD_TOKEN_SECRET in config/.env'); }
define('ROOT_PATH',     dirname(__DIR__));
define('UPLOAD_PATH',   ROOT_PATH . '/uploads');
define('DOWNLOAD_PATH', ROOT_PATH . '/secure_downloads');

unset($__defaults, $__dbSettings);
