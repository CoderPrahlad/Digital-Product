<?php
$pageTitle = 'Dashboard';
requireAdmin();

// ── Filter params ─────────────────────────────────────────────────────
$fMonth = isset($_GET['fm'])   ? (int)$_GET['fm']   : (int)date('n');
$fYear  = isset($_GET['fy'])   ? (int)$_GET['fy']   : (int)date('Y');
$fMode  = isset($_GET['mode']) ? $_GET['mode']       : 'month'; // month | year | alltime

// ── Mode ke hisaab se WHERE clause ───────────────────────────────────
if ($fMode === 'alltime') {
    $whereO  = "1=1";
    $whereOJ = "1=1";
    $whereU  = "1=1";
    $bindO   = [];
    $bindU   = [];
} elseif ($fMode === 'year') {
    $whereO  = "YEAR(created_at)=?";
    $whereOJ = "YEAR(o.created_at)=?";
    $whereU  = "YEAR(created_at)=?";
    $bindO   = [$fYear];
    $bindU   = [$fYear];
} else {
    $whereO  = "MONTH(created_at)=? AND YEAR(created_at)=?";
    $whereOJ = "MONTH(o.created_at)=? AND YEAR(o.created_at)=?";
    $whereU  = "MONTH(created_at)=? AND YEAR(created_at)=?";
    $bindO   = [$fMonth, $fYear];
    $bindU   = [$fMonth, $fYear];
}

// ── Helper ───────────────────────────────────────────────────────────
function fq($pdo, $sql, $params) {
    if (empty($params)) return $pdo->query($sql)->fetchColumn();
    $s = $pdo->prepare($sql); $s->execute($params); return $s->fetchColumn();
}
function fqAll($pdo, $sql, $params) {
    if (empty($params)) return $pdo->query($sql)->fetchAll();
    $s = $pdo->prepare($sql); $s->execute($params); return $s->fetchAll();
}

// ── ALL-TIME stats (hamesha fixed) ───────────────────────────────────
$totalUsers    = (int)$pdo->query("SELECT COUNT(*) FROM users")->fetchColumn();
$totalBuyers   = (int)$pdo->query("SELECT COUNT(*) FROM users WHERE role='buyer'")->fetchColumn();
$totalSellers  = (int)$pdo->query("SELECT COUNT(*) FROM users WHERE role='seller'")->fetchColumn();
$totalProducts = (int)$pdo->query("SELECT COUNT(*) FROM products WHERE status='active'")->fetchColumn();
$totalPending  = (int)$pdo->query("SELECT COUNT(*) FROM products WHERE approval_status='pending'")->fetchColumn();
$thisWeekRev   = (float)$pdo->query("SELECT COALESCE(SUM(amount),0) FROM orders WHERE status IN ('paid','delivered') AND created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)")->fetchColumn();
$todayRev      = (float)$pdo->query("SELECT COALESCE(SUM(amount),0) FROM orders WHERE status IN ('paid','delivered') AND DATE(created_at)=CURDATE()")->fetchColumn();

// ── FILTERED stats ────────────────────────────────────────────────────
$totalRevenue    = (float)fq($pdo, "SELECT COALESCE(SUM(amount),0) FROM orders WHERE status IN ('paid','delivered') AND $whereO", $bindO);
$filteredMonthRev = $totalRevenue;
$totalOrders     = (int)fq($pdo, "SELECT COUNT(*) FROM orders WHERE $whereO", $bindO);
$filteredMonthOrders = $totalOrders;
$pendingOrders   = (int)fq($pdo, "SELECT COUNT(*) FROM orders WHERE status='pending' AND $whereO", $bindO);
$deliveredOrders = (int)fq($pdo, "SELECT COUNT(*) FROM orders WHERE status='delivered' AND $whereO", $bindO);
$cancelledOrders = (int)fq($pdo, "SELECT COUNT(*) FROM orders WHERE status='rejected' AND $whereO", $bindO);
$refundedOrders  = (int)fq($pdo, "SELECT COUNT(*) FROM orders WHERE status='refunded' AND $whereO", $bindO);
$filteredMonthUsers = (int)fq($pdo, "SELECT COUNT(*) FROM users WHERE $whereU", $bindU);
$avgOrderVal     = $totalOrders > 0 ? $totalRevenue / $totalOrders : 0;

// ── Top products ──────────────────────────────────────────────────────
$topProds = fqAll($pdo, "SELECT p.title, p.image, COUNT(o.id) sales, COALESCE(SUM(o.amount),0) rev FROM orders o JOIN products p ON p.id=o.product_id WHERE o.status IN ('paid','delivered') AND $whereOJ GROUP BY o.product_id ORDER BY sales DESC LIMIT 5", $bindO);
// ── New users ─────────────────────────────────────────────────────────
$newUsers = fqAll($pdo, "SELECT DATE(created_at) d, COUNT(*) cnt FROM users WHERE $whereU GROUP BY DATE(created_at) ORDER BY d ASC", $bindU);

// ── Recent orders ─────────────────────────────────────────────────────
$recentOrders = fqAll($pdo, "SELECT o.order_ref,o.amount,o.status,o.created_at,u.name uname,p.title ptitle FROM orders o JOIN users u ON u.id=o.user_id JOIN products p ON p.id=o.product_id WHERE $whereOJ ORDER BY o.created_at DESC LIMIT 5", $bindO);
// ── Status distribution ───────────────────────────────────────────────
$statusDist = fqAll($pdo, "SELECT status, COUNT(*) cnt FROM orders WHERE $whereO GROUP BY status", $bindO);

// ── Revenue chart data ────────────────────────────────────────────────
$revDays = fqAll($pdo, "SELECT DATE(created_at) d, COALESCE(SUM(amount),0) rev FROM orders WHERE status IN ('paid','delivered') AND $whereO GROUP BY DATE(created_at) ORDER BY d ASC", $bindO);

// ── All 12 months revenue (JS ke liye) ───────────────────────────────
$allMonthRevData = [];
for ($m = 1; $m <= 12; $m++) {
    $q = $pdo->prepare("SELECT COALESCE(SUM(amount),0) FROM orders WHERE status IN ('paid','delivered') AND MONTH(created_at)=? AND YEAR(created_at)=?");
    $q->execute([$m, $fYear]);
    $allMonthRevData[$m] = (float)$q->fetchColumn();
}

// ── Growth comparisons (hamesha real current vs last month) ──────────
$lastMonthRev    = (float)$pdo->query("SELECT COALESCE(SUM(amount),0) FROM orders WHERE status IN ('paid','delivered') AND MONTH(created_at)=MONTH(NOW()-INTERVAL 1 MONTH) AND YEAR(created_at)=YEAR(NOW()-INTERVAL 1 MONTH)")->fetchColumn();
$thisMonthRev    = (float)$pdo->query("SELECT COALESCE(SUM(amount),0) FROM orders WHERE status IN ('paid','delivered') AND MONTH(created_at)=MONTH(NOW()) AND YEAR(created_at)=YEAR(NOW())")->fetchColumn();
$lastMonthUsers  = (int)$pdo->query("SELECT COUNT(*) FROM users WHERE MONTH(created_at)=MONTH(NOW()-INTERVAL 1 MONTH) AND YEAR(created_at)=YEAR(NOW()-INTERVAL 1 MONTH)")->fetchColumn();
$thisMonthUsers  = (int)$pdo->query("SELECT COUNT(*) FROM users WHERE MONTH(created_at)=MONTH(NOW()) AND YEAR(created_at)=YEAR(NOW())")->fetchColumn();
$lastMonthOrders = (int)$pdo->query("SELECT COUNT(*) FROM orders WHERE MONTH(created_at)=MONTH(NOW()-INTERVAL 1 MONTH) AND YEAR(created_at)=YEAR(NOW()-INTERVAL 1 MONTH)")->fetchColumn();
$thisMonthOrders = (int)$pdo->query("SELECT COUNT(*) FROM orders WHERE MONTH(created_at)=MONTH(NOW()) AND YEAR(created_at)=YEAR(NOW())")->fetchColumn();
$lastMonthProds  = (int)$pdo->query("SELECT COUNT(*) FROM products WHERE status='active' AND MONTH(created_at)=MONTH(NOW()-INTERVAL 1 MONTH) AND YEAR(created_at)=YEAR(NOW()-INTERVAL 1 MONTH)")->fetchColumn();
$thisMonthProds  = (int)$pdo->query("SELECT COUNT(*) FROM products WHERE status='active' AND MONTH(created_at)=MONTH(NOW()) AND YEAR(created_at)=YEAR(NOW())")->fetchColumn();

$revGrowth   = $lastMonthRev    > 0 ? round((($thisMonthRev    - $lastMonthRev)    / $lastMonthRev)    * 100, 1) : 0;
$userGrowth  = $lastMonthUsers  > 0 ? round((($thisMonthUsers  - $lastMonthUsers)  / $lastMonthUsers)  * 100, 1) : 0;
$orderGrowth = $lastMonthOrders > 0 ? round((($thisMonthOrders - $lastMonthOrders) / $lastMonthOrders) * 100, 1) : 0;
$prodGrowth  = $lastMonthProds  > 0 ? round((($thisMonthProds  - $lastMonthProds)  / $lastMonthProds)  * 100, 1) : 0;

// ── Chart date range ──────────────────────────────────────────────────
$today = date('Y-m-d');
if ($fMode === 'alltime') {
    $firstDate = $pdo->query("SELECT DATE(MIN(created_at)) FROM orders")->fetchColumn();
    $startD = new DateTime($firstDate ?: $today);
    $endD   = new DateTime($today);
} elseif ($fMode === 'year') {
    $startD = new DateTime("$fYear-01-01");
    $endD   = ($fYear == date('Y')) ? new DateTime($today) : new DateTime("$fYear-12-31");
} else {
    $daysInMonth = cal_days_in_month(CAL_GREGORIAN, $fMonth, $fYear);
    $startD = new DateTime(sprintf('%04d-%02d-01', $fYear, $fMonth));
    $limitDay = ($fYear == date('Y') && $fMonth == date('n')) ? $today : sprintf('%04d-%02d-%02d', $fYear, $fMonth, $daysInMonth);
    $endD = new DateTime($limitDay);
}

// ── Build chart arrays ────────────────────────────────────────────────
$allDays = [];
$cur = clone $startD;
while ($cur <= $endD) { $allDays[$cur->format('Y-m-d')] = 0; $cur->modify('+1 day'); }
foreach ($revDays as $r) { if (isset($allDays[$r['d']])) $allDays[$r['d']] = (float)$r['rev']; }
$revLabels = []; $revData = [];
foreach ($allDays as $date => $rev) { $revLabels[] = date('d M', strtotime($date)); $revData[] = $rev; }

$statusLabels = []; $statusData = []; $statusColors = [];
$scMap = ['paid'=>'#6366f1','pending'=>'#f59e0b','delivered'=>'#10b981','rejected'=>'#ef4444','refunded'=>'#3b82f6'];
foreach ($statusDist as $s) {
    $statusLabels[] = ucfirst($s['status']);
    $statusData[]   = (int)$s['cnt'];
    $statusColors[] = $scMap[$s['status']] ?? '#94a3b8';
}

$allUD = [];
$cur2 = clone $startD;
while ($cur2 <= $endD) { $allUD[$cur2->format('Y-m-d')] = 0; $cur2->modify('+1 day'); }
foreach ($newUsers as $u) { if (isset($allUD[$u['d']])) $allUD[$u['d']] = (int)$u['cnt']; }
$userLabels = []; $userData = [];
foreach ($allUD as $date => $cnt) { $userLabels[] = date('d M', strtotime($date)); $userData[] = $cnt; }

$monthName = date('F', mktime(0,0,0,$fMonth,1));

// Status color map for badges
$sc2 = [
    'paid'     => ['color'=>'#6366f1','bg'=>'rgba(99,102,241,.15)'],
    'pending'  => ['color'=>'#f59e0b','bg'=>'rgba(245,158,11,.15)'],
    'delivered'=> ['color'=>'#10b981','bg'=>'rgba(16,185,129,.15)'],
    'rejected' => ['color'=>'#ef4444','bg'=>'rgba(239,68,68,.15)'],
    'refunded' => ['color'=>'#3b82f6','bg'=>'rgba(59,130,246,.15)'],
];

return compact('totalUsers','totalBuyers','totalSellers','totalProducts','totalPending','thisWeekRev','todayRev','totalRevenue','totalOrders','pendingOrders','deliveredOrders','cancelledOrders','refundedOrders','topProds','recentOrders','statusLabels','statusData','statusColors','today','userLabels','userData','fMonth','fYear','fMode','monthName','revGrowth','userGrowth','orderGrowth','prodGrowth','allMonthRevData');
