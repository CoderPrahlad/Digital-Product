<?php
// Local companion service. Never serve this tree as a public document root.
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$allowed = json_decode(file_get_contents(__DIR__.'/routes.json'), true);
if (preg_match('~^/uploads/(products|proofs)/[a-z0-9_.-]+\.(png|jpg|jpeg|gif|webp|pdf)$~iD',$path)) {
    if (strpos($path,'/uploads/proofs/') === 0) {
        require __DIR__.'/config/config.php';
        require __DIR__.'/config/functions.php';
        if (!isAdmin()) { http_response_code(403); exit; }
    }
    $file = __DIR__.$path;
    if (!is_file($file)) { http_response_code(404); exit; }
    header('X-Content-Type-Options: nosniff');
    header('Content-Type: '.mime_content_type($file));
    readfile($file);
    exit;
}
if (!in_array(substr($path,1),$allowed,true)) { http_response_code(404); exit; }
$_SERVER['PHP_SELF'] = $_SERVER['SCRIPT_NAME'] = $path;
require __DIR__.$path;
