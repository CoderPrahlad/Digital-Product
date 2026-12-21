<?php
// Server variables override local values. Keep credentials out of $_ENV and $_SERVER.
function storeEnv(string $key, string $fallback = ''): string
{
    static $values = null;
    if ($values === null) {
        $values = [];
        $path = __DIR__ . '/.env';
        foreach (is_file($path) ? file($path, FILE_IGNORE_NEW_LINES) : [] as $line) {
            $line = trim($line);
            if ($line === '' || $line[0] === '#') continue;
            if (!preg_match('/^([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/', $line, $parts)) {
                throw new RuntimeException('Invalid line in config/.env');
            }
            $value = $parts[2];
            if (substr($value, 0, 1) === '"') {
                $value = json_decode($value, true, 2, JSON_THROW_ON_ERROR);
            } elseif (substr($value, 0, 1) === "'") {
                if (strlen($value) < 2 || substr($value, -1) !== "'") {
                    throw new RuntimeException('Unclosed quote in config/.env');
                }
                $value = substr($value, 1, -1);
            }
            $values[$parts[1]] = $value;
        }
    }
    $server = getenv($key);
    return $server === false ? ($values[$key] ?? $fallback) : $server;
}
