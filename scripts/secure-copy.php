<?php
if (PHP_SAPI!=='cli') exit(1);
require __DIR__.'/../backend/config/config.php';
if (DB_NAME!=='devstore_react' || !in_array(DB_HOST,['localhost','127.0.0.1'],true)
    || $pdo->query('SELECT DATABASE()')->fetchColumn()!=='devstore_react') exit(2);
$pdo->beginTransaction();
try {
    foreach (['users','admins'] as $table) {
        $update=$pdo->prepare("UPDATE $table SET password=? WHERE id=?");
        $changed=0;
        foreach($pdo->query("SELECT id,password FROM $table FOR UPDATE")->fetchAll() as $account) {
            $old=$account['password'];
            if ($old==='' || password_get_info($old)['algoName']!=='unknown') continue;
            $hash=password_hash($old,PASSWORD_ARGON2ID);
            if (!$hash || !password_verify($old,$hash)) throw new Exception('Hash verification failed');
            $update->execute([$hash,$account['id']]);
            $changed++;
        }
        foreach ($pdo->query("SELECT password FROM $table WHERE password<>''")->fetchAll() as $row) {
            if (password_get_info($row['password'])['algoName']==='unknown') throw new Exception('Invalid stored hash');
        }
        echo "$table: $changed migrated\n";
    }
    $pdo->commit();
    echo "Local copy verified\n";
} catch(Throwable $e) {
    $pdo->rollBack();
    fwrite(STDERR,"Migration rolled back\n");
    exit(3);
}
