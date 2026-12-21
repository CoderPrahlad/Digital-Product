<?php
$pageTitle = 'Live Demos';
require __DIR__.'/includes/header.php';
$items = $pdo->query("SELECT id,title,image FROM products WHERE status='active' ORDER BY sort_order,created_at DESC")->fetchAll();
array_unshift($items, ['id'=>-1,'title'=>'Khevle Coder','image'=>null]);
$shown = 0;
?>

<link rel="stylesheet" href="<?= SITE_URL ?>/assets/css/demo.css?v=<?= filemtime(__DIR__.'/assets/css/demo.css') ?>">
<div class="demo-page">
<div class="store-intro">
<span class="hero-badge">&#128640; &nbsp;PREMIUM STORE</span>
<h1><?= clean(SITE_NAME) ?> <em>STORE</em></h1>
<p>High-quality game source codes with <b>Instant Automatic Delivery</b>.</p>
</div>
<div class="demo-grid">
<?php foreach ($items as $item):
    $data = json_decode(getSetting($pdo,'product_demo_'.$item['id'],'[]'),true);
    $links = array_intersect_key(['user'=>null,'admin'=>null], $data ?: []);
    if (!$links) continue;
    $shown++;
    $title = clean($data['display_name'] ?? $item['title']);
    $preview = $data['preview'] ?? ($item['image'] ? SITE_URL.'/uploads/products/'.$item['image'] : '');
?>
<article class="product-card store-card">
<div class="card-img-wrap"><span class="card-badge">&#9889; Instant</span>
<?php if ($preview): ?>
<img src="<?= clean($preview) ?>" alt="<?= $title ?>" referrerpolicy="no-referrer" loading="lazy">
<?php else: ?>
<div class="demo-phone" aria-hidden="true"><b>&lt;/&gt;</b><span><?= $title ?></span></div>
<?php endif ?>
</div>
<div class="card-body">
<div class="demo-title">
<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="white" fill-rule="evenodd" d="M2 5 12 1 22 5V19L12 23 2 19ZM5 6 12 9 19 6 12 3.5ZM13 11V20L20 17V8Z"/></svg>
<div><h2><?= $title ?></h2><?= $title ?> Demo</div>
</div>
<ul class="card-features"><li>Premium Source Code</li><li>Bug Free &amp; Clean</li><li>Easy Installation</li></ul>
<?php foreach ($links as $role=>$_):
    $entry = $data[$role]; ?>
<div class="demo-login">
<strong><?= ucfirst($role) ?> Demo</strong>
<?php if ($role==='user'): ?><div>Register Yourself</div><?php endif ?>
<a href="<?= clean($entry['url']) ?>" target="_blank" rel="noopener noreferrer"><?= clean($entry['url']) ?></a>
<?php if ($role==='admin'): ?>
<?php if ($entry['login']!==''): ?><div>ID: <?= clean($entry['login']) ?></div><?php endif ?>
<?php if ($entry['password']!==''): ?><div>Pass: <?= clean($entry['password']) ?></div><?php endif ?>
<?php endif ?>
</div>
<?php endforeach ?>
<div class="demo-actions">
<?php foreach ($links as $role=>$_): $entry = $data[$role]; ?>
<a class="btn btn-primary <?= $role ?>" href="<?= clean($entry['url']) ?>" target="_blank" rel="noopener noreferrer"><?= clean(($entry['label'] ?? '') ?: ucfirst($role).' Demo') ?></a>
<?php endforeach ?>
</div>
</div>
</article>
<?php endforeach ?>
</div>
<?php if (!$shown): ?><p style="text-align:center">No demos available yet.</p><?php endif ?>
</div>
<?php require __DIR__.'/includes/footer.php'; ?>
