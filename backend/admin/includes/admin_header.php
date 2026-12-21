<?php
ob_start();
require_once dirname(__DIR__, 2) . '/config/config.php';
require_once dirname(__DIR__, 2) . '/config/functions.php';
requireAdmin();
$currentPage = basename($_SERVER['PHP_SELF']);
?>
<!DOCTYPE html>
<html lang="en">
<head>
<link rel="icon" type="image/svg+xml" href="<?= SITE_URL ?>/assets/img/favicon.svg">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1,user-scalable=no">
<title><?= isset($pageTitle) ? clean($pageTitle).' — Admin' : 'Admin Panel' ?></title>
<link rel="stylesheet" href="<?= SITE_URL ?>/assets/css/style.css">
<link rel="stylesheet" href="<?= SITE_URL ?>/admin/assets/admin.css">
<link rel="stylesheet" href="<?= SITE_URL ?>/assets/css/panels.css?v=<?= filemtime(dirname(__DIR__,2).'/assets/css/panels.css') ?>">
<link rel="stylesheet" href="<?= SITE_URL ?>/admin/assets/workspace.css?v=<?= filemtime(__DIR__.'/../assets/workspace.css') ?>">
<script>
function toggleAdminSidebar() {
  var sidebar = document.getElementById('adminSidebar');
  var overlay = document.getElementById('adminOverlay');
  if (!sidebar || !overlay) return;
  var isOpen = sidebar.classList.contains('open');
  sidebar.classList.toggle('open', !isOpen);
  overlay.classList.toggle('open', !isOpen);
  document.body.style.overflow = !isOpen ? 'hidden' : '';
}
</script>
</head>
<body class="store-admin" data-page="<?= clean(basename($currentPage,'.php')) ?>">
<?php require __DIR__.'/admin_icons.php'; ?>
<div class="admin-mobile-bar">
  <a href="<?= SITE_URL ?>/admin/dashboard.php" class="logo">⚡ <?= SITE_NAME ?></a>
  <button class="admin-hamburger" onclick="toggleAdminSidebar()" aria-label="Menu">☰</button>
</div>
<div class="admin-sidebar-overlay" id="adminOverlay" onclick="toggleAdminSidebar()"></div>
<div class="admin-layout">
  <aside class="admin-sidebar" id="adminSidebar">
    <a href="<?= SITE_URL ?>/admin/dashboard.php" class="logo">⚡ <?= SITE_NAME ?></a>
    <div class="panel-label">Overview</div>
    <nav class="sidebar-nav">
      <a href="<?= SITE_URL ?>/admin/dashboard.php"  class="<?= $currentPage==='dashboard.php' ?'active':'' ?>"><svg class="panel-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/></svg><span>Dashboard</span></a>
      <div class="panel-label">Catalog</div>
      <a href="<?= SITE_URL ?>/admin/products.php"   class="<?= $currentPage==='products.php'  ?'active':'' ?>"><svg class="panel-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 3 7v10l9 5 9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5"/></svg><span>Products</span></a>
      <a href="<?= SITE_URL ?>/admin/demos.php" class="<?= $currentPage==='demos.php' ?'active':'' ?>"><svg class="panel-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v16H3zM10 8l6 4-6 4z"/></svg><span>Demos</span></a>
      <a href="<?= SITE_URL ?>/admin/marketplace.php"  class="<?= $currentPage==='marketplace.php'?'active':'' ?>"><svg class="panel-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10l2-7h14l2 7q-3 4-6 0-3 4-6 0-3 4-6 0M5 12v9h14v-9M10 21v-6h4v6"/></svg><span>Marketplace</span></a>
      <a href="<?= SITE_URL ?>/admin/categories.php" class="<?= $currentPage==='categories.php'?'active':'' ?>"><svg class="panel-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h9l10 10-9 9L3 12zM8 8h.1"/></svg><span>Categories</span></a>
      <div class="panel-label">Commerce</div>
      <a href="<?= SITE_URL ?>/admin/orders.php"     class="<?= $currentPage==='orders.php'    ?'active':'' ?>"><svg class="panel-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6M9 12h5"/></svg><span>Orders</span></a>
      <a href="<?= SITE_URL ?>/admin/gateways.php"   class="<?= $currentPage==='gateways.php'  ?'active':'' ?>"><svg class="panel-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5h20v14H2zM2 10h20M6 15h4"/></svg><span>Gateways</span></a>
      <a href="<?= SITE_URL ?>/admin/users.php"      class="<?= $currentPage==='users.php'     ?'active':'' ?>"><svg class="panel-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 21v-2a6 6 0 00-12 0v2M9 3a4 4 0 100 8 4 4 0 100-8M16 4a4 4 0 010 7M17 14q5 1 5 7"/></svg><span>Users</span></a>
      <div class="panel-label">Management</div>
      <a href="<?= SITE_URL ?>/admin/analytics.php"  class="<?= $currentPage==='analytics.php' ?'active':'' ?>"><svg class="panel-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3v18h18M8 16v-5M13 16V5M18 16V8"/></svg><span>Analytics</span></a>
      <a href="<?= SITE_URL ?>/admin/settings.php"   class="<?= $currentPage==='settings.php'  ?'active':'' ?>"><svg class="panel-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h4m4 0h10M3 17h10m4 0h4M9 5a2 2 0 100 4 2 2 0 100-4M15 15a2 2 0 100 4 2 2 0 100-4"/></svg><span>Settings</span></a>
    </nav>
    <div style="margin-top:auto;padding-top:20px;border-top:1px solid var(--border);position:sticky;bottom:0;background:var(--bg2);padding-bottom:8px">
      <a href="<?= SITE_URL ?>" target="_blank" style="display:block;padding:8px 12px;color:var(--muted);font-size:13px"><svg class="panel-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3h7v7M21 3 10 14M10 5H4v15h15v-6"/></svg><span>View Site</span></a>
      <a href="<?= SITE_URL ?>/admin/logout.php" style="display:block;padding:8px 12px;color:var(--danger);font-size:13px"><svg class="panel-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4H4v16h6M10 12h12M17 7l5 5-5 5"/></svg><span>Logout</span></a>
    </div>
  </aside>
  <main class="admin-main">
<?php
$fs=flash('success'); $fe=flash('error');
if ($fs) echo '<div class="alert alert-success" data-auto-hide>✓ '.clean($fs).'</div>';
if ($fe) echo '<div class="alert alert-error"   data-auto-hide>✗ '.clean($fe).'</div>';
?>
