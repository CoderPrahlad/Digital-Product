<?php
if (defined('REACT_ACCOUNT')) {
    $pick = static function($rows,$keys) {
        $allowed=array_flip(explode(' ',$keys));
        return array_map(static function($row) use ($allowed) {return array_intersect_key($row,$allowed);},$rows);
    };
    $wish=$pdo->prepare("SELECT p.id,p.title,p.slug,p.price,p.discount_price,p.image FROM wishlist w JOIN products p ON p.id=w.product_id WHERE w.user_id=? AND p.status='active' ORDER BY w.created_at DESC");
    $wish->execute([$uid]);
    foreach ($orders as $i=>$order) if (!in_array($order['status'],['paid','delivered'],true)) unset($orders[$i]['download_token']);
    return compact('me','es','refCode','refLink','refStats','refUsers','buyerFeePct','commissionPct','tab')+[
        'name'=>$_SESSION['user_name']??'',
        'orders'=>$pick($orders,'title image slug order_ref amount status download_token created_at'),
        'wishlist'=>$wish->fetchAll(PDO::FETCH_ASSOC),
        'products'=>$pick($myProds,'id title image price seller_base_price approval_status reject_reason status slug'),
        'edit'=>$editProd?$pick([$editProd],'id title short_desc description demo_url features image')[0]:null,
        'categories'=>$pick($categories,'id name'),
        'withdrawals'=>$pick($wh,'amount status note created_at'),
        'pending'=>$pendingW?$pendingW['amount']:null,
        'wallet'=>$pick($walletTx,'amount type description created_at')
    ];
}

