<?php
require __DIR__.'/config/config.php';
require __DIR__.'/config/functions.php';
header('Content-Type: application/json');
header('Cache-Control: private, no-store');
if(isset($_GET['staff'])){
    $page=$_GET['staff'];
    $staff=['site'=>SITE_NAME,'admin'=>isAdmin(),'csrf'=>csrf_token(),'messages'=>array_values(array_filter([flash('success'),flash('error'),flash('info')]))];
    if ($page==='login') $staff['setup']=!(int)$pdo->query("SELECT COUNT(*) FROM admins")->fetchColumn();
    if(isAdmin() && $page==='dashboard') $staff['metrics']=require __DIR__.'/admin/overview-data.php';
    if(isAdmin() && $page==='categories') $staff['categories']=$pdo->query('SELECT c.id,c.name,COUNT(p.id) AS product_count FROM categories c LEFT JOIN products p ON p.category_id=c.id GROUP BY c.id ORDER BY c.name')->fetchAll(PDO::FETCH_ASSOC);
    if(isAdmin() && $page==='demos'){
        $id=(int)($_GET['id']??-1);
        $items=$pdo->query("SELECT id,title,status,image FROM products ORDER BY title")->fetchAll(PDO::FETCH_ASSOC);
        array_unshift($items,['id'=>-1,'title'=>'Khevle Coder','status'=>'standalone']);
        foreach ($items as $index=>$item){
            $demo=json_decode(getSetting($pdo,'product_demo_'.$item['id'],'{}'),true)?:[];
            $items[$index]['saved']=(bool)$demo;
            $items[$index]['demo_name']=$demo['display_name']??$item['title'];
            $items[$index]['thumbnail']=$demo['thumbnail']??null;
            $items[$index]['preview']=$demo['preview']??'';
            if ((int)$item['id']===$id){
                $staff['selected']=$item;
                $staff['demo']=$demo;
            }
        }
        $staff['items']=$items;
    }
    if(isAdmin() && $page==='products'){
        $staff['items']=$pdo->query("SELECT p.id,p.title,p.image,p.price,p.discount_price,p.view_count,p.seller_base_price,IF(COALESCE(p.file_path,'')<>'',1,0) has_file,p.slug,p.status,p.approval_status,p.seller_id,p.created_at,c.name cname,u.name sname,u.email semail FROM products p LEFT JOIN categories c ON c.id=p.category_id LEFT JOIN users u ON u.id=p.seller_id ORDER BY p.sort_order,p.created_at DESC")->fetchAll(PDO::FETCH_ASSOC);
        foreach($staff['items'] as $k=>$product) {
            if($product['seller_id']) $staff['items'][$k]['earning']=vendorSellerEarning($pdo,$product['seller_base_price']?:$product['price']);
        }
        $staff['categories']=$pdo->query("SELECT id,name FROM categories ORDER BY name")->fetchAll(PDO::FETCH_ASSOC);
        $id=(int)($_GET['edit']??0);
        if($id>0){
            $s=$pdo->prepare("SELECT id,title,category_id,slug,short_desc,description,features,price,discount_price,offer_ends_at,demo_url,status,sort_order,image,file_path FROM products WHERE id=?");
            $s->execute([$id]);
            $staff['edit']=$s->fetch(PDO::FETCH_ASSOC);
            $s=$pdo->prepare("SELECT id,image FROM product_images WHERE product_id=? ORDER BY id");
            $s->execute([$id]);
            $staff['gallery']=$s->fetchAll(PDO::FETCH_ASSOC);
        }
    }
    echo json_encode($staff,JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
$down = getSetting($pdo,'maintenance_mode','0')==='1' && !isAdmin();
$data=['site'=>SITE_NAME,'maintenance'=>$down];
if (!$down && !isset($_GET['api'])) {
    if (!empty($_GET['ref']) && is_string($_GET['ref'])) $_SESSION['referral_code']=clean($_GET['ref']);
    if (!empty($_GET['slug'])) {
        $find=$pdo->prepare("SELECT id FROM products WHERE slug=? AND status='active' LIMIT 1");
        $find->execute([$_GET['slug']]);
        $id=$find->fetchColumn();
        if ($id && empty($_SESSION['viewed_products'][$id])) {
            $pdo->prepare('UPDATE products SET view_count=view_count+1 WHERE id=?')->execute([$id]);
            $_SESSION['viewed_products'][$id]=time();
        }
    }
    $data += [
        'role'=>isLoggedIn()?($_SESSION['user_role']??'buyer'):null,
        'uid'=>(int)($_SESSION['user_id']??0),'csrf'=>csrf_token(),
        'ref'=>$_SESSION['referral_code']??'','logo'=>LOGO_URL,
        'google'=>(bool)getSetting($pdo,'google_client_id',''),
        'crypto'=>(bool)activeCryptoGateways($pdo),'wa'=>WA_NUMBER,
        'telegram'=>TG_CHANNEL_URL,'youtube'=>YT_CHANNEL_URL,'analytics'=>GA4_ID,
        'owner'=>OWNER_TG_USERNAME,'ownerUrl'=>OWNER_TG_URL,
        'messages'=>array_values(array_filter([flash('success'),flash('error'),flash('info')]))
    ];
}
if (!$down && isset($_GET['account']) && isLoggedIn()) {
    define('REACT_ACCOUNT',true);
    $_GET = array_intersect_key($_GET,array_flip(['tab','pid']));
    $data['account']=require __DIR__.'/dashboard.php';
}
echo json_encode($data,JSON_INVALID_UTF8_SUBSTITUTE);
