<?php
$pageTitle = 'Demos';
require_once __DIR__.'/includes/admin_header.php';
$products = $pdo->query("SELECT id,title,status FROM products ORDER BY title")->fetchAll(PDO::FETCH_UNIQUE | PDO::FETCH_ASSOC);
$products = [-1=>['title'=>'Khevle Coder','status'=>'standalone']] + $products;
$id = (int)($_GET['id'] ?? -1);
$roles = ['user'=>'User Demo', 'admin'=>'Admin Demo'];
$fields = [
    'user'=>['url'=>'Registration link'],
    'admin'=>['url'=>'Link', 'login'=>'Login ID', 'password'=>'Demo password', 'label'=>'Button text']
];
$key = 'product_demo_'.$id;
$demo = json_decode(getSetting($pdo,$key,'{}'),true) ?: [];
$preview = $demo['preview'] ?? '';
$displayName = $demo['display_name'] ?? '';
$error = '';
if ($_SERVER['REQUEST_METHOD']==='POST') {
    verifyCsrf();
    if (!isset($products[$id])) die('Select a valid product.');
    $removeThumbnail = static function ($name) {
        if (!preg_match('/^demo_[a-f0-9]{32}\.(jpg|png|webp)$/D', $name)) return;
        $path = UPLOAD_PATH.'/products/'.$name;
        if (is_file($path)) unlink($path);
    };
    if (($_POST['action'] ?? '') === 'delete_demo') {
        setSetting($pdo, $key, '[]');
        $removeThumbnail($demo['thumbnail'] ?? '');
        flash('success', 'Demo card deleted. The product was kept.');
        redirect(SITE_URL.'/admin/demos.php');
        exit;
    }
    $previous = $demo;
    $demo = [];
    $displayName = trim((string)($_POST['display_name'] ?? ''));
    if (mb_strlen($displayName, 'UTF-8') > 120) $error = 'Product name must be 120 characters or fewer.';
    $preview = trim((string)($_POST['preview'] ?? ''));
    if ($preview !== '' && (strlen($preview)>2048 || !filter_var($preview,FILTER_VALIDATE_URL) || !preg_match('~^https?://~i',$preview))) {
        $error = 'Enter a valid preview image URL.';
    }
    foreach ($roles as $role=>$title) {
        foreach ($fields[$role] as $field=>$name) {
            $value = trim((string)($_POST[$role][$field] ?? ''));
            if (strlen($value)>($field==='url'?2048:512)) $error = "$title – $name is too long.";
            $demo[$role][$field] = $value;
        }
        $url = $demo[$role]['url'];
        if ($role==='admin' && !empty($previous[$role]['sample']) && $demo[$role]['login']===$previous[$role]['login'] && $demo[$role]['password']===$previous[$role]['password']) {
            $demo[$role]['sample'] = true;
        }
        if (!$url) {
            if (array_filter($demo[$role],'strlen')) $error = "Enter a link for $title or clear all its fields.";
            unset($demo[$role]);
        } elseif (!filter_var($url,FILTER_VALIDATE_URL) || !preg_match('~^https?://~i',$url) || strpos($url,chr(92)) !== false) {
            $error = "Enter a valid HTTP or HTTPS link for $title.";
        }
    }
    $upload = $_FILES['thumbnail'] ?? null;
    if (!$error && $upload && $upload['error'] !== UPLOAD_ERR_NO_FILE) {
        $types = [IMAGETYPE_JPEG=>'jpg', IMAGETYPE_PNG=>'png', IMAGETYPE_WEBP=>'webp'];
        $info = $upload['error'] === UPLOAD_ERR_OK ? @getimagesize($upload['tmp_name']) : false;
        if (!$demo) {
            $error = 'Add a demo link before uploading a thumbnail.';
        } elseif (!$info || !isset($types[$info[2]])) {
            $error = 'Upload a valid JPG, PNG or WebP thumbnail within the server upload limit.';
        } else {
            $name = 'demo_'.bin2hex(random_bytes(16)).'.'.$types[$info[2]];
            if (move_uploaded_file($upload['tmp_name'], UPLOAD_PATH.'/products/'.$name)) {
                $demo['thumbnail'] = $name;
                $preview = '';
            } else {
                $error = 'Could not save the thumbnail.';
            }
        }
    } elseif ($demo && !$error && $preview === '' && empty($_POST['remove_thumbnail']) && !empty($previous['thumbnail'])) {
        $demo['thumbnail'] = $previous['thumbnail'];
    }
    if (!$error) {
        if ($demo && $preview !== '') $demo['preview'] = $preview;
        if ($demo && $displayName !== '') $demo['display_name'] = $displayName;
        setSetting($pdo,$key,json_encode($demo,JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES));
        $old = $previous['thumbnail'] ?? '';
        if ($old !== ($demo['thumbnail'] ?? '')) $removeThumbnail($old);
        flash('success',$demo?'Demo saved.':'Demo removed.');
        redirect(SITE_URL.'/admin/demos.php?id='.$id);
    }
    if ($error) {
        flash('error',$error);
        redirect(SITE_URL.'/admin/demos.php?id='.$id);
    }
}
?>
<link rel="stylesheet" href="<?= SITE_URL ?>/admin/assets/demos.css?v=<?= filemtime(__DIR__.'/assets/demos.css') ?>">
<section class="demo-editor">
  <div class="de-heading">
    <div><div class="de-kicker">Storefront / Demos</div><h1>Product demos</h1></div>
    <a class="btn btn-outline" href="<?= SITE_URL ?>/demo.php" target="_blank" rel="noopener">View public demos ↗</a>
  </div>
  <form method="get" class="de-select">
    <label for="demo-product">Choose listing</label>
    <select class="form-control" id="demo-product" name="id" required>
      <option value="">Select product</option>
      <?php foreach ($products as $pid=>$product): ?>
      <?php $savedDemo = json_decode(getSetting($pdo,'product_demo_'.$pid,'[]'),true); ?>
      <option value="<?= (int)$pid ?>" <?= $id==$pid?'selected':'' ?>><?= clean($pid==-1 ? ($savedDemo['display_name'] ?? $product['title']) : $product['title']) ?> · <?= clean(ucfirst($product['status'])) ?><?= $savedDemo?' · Demo saved':'' ?></option>
      <?php endforeach ?>
    </select>
    <button class="btn btn-outline">Load</button>
  </form>
  <?php if(isset($products[$id])): ?>
  <?php if($error): ?><div role="alert" class="alert alert-error"><?= clean($error) ?></div><?php endif ?>
  <form method="post" autocomplete="off" class="de-layout" id="demo-editor">
    <?= csrf_field() ?>
    <div class="de-fields">
      <section class="de-block">
        <label>Product name
          <input class="form-control" name="display_name" maxlength="120" placeholder="<?= clean($products[$id]['title']) ?>" value="<?= clean($displayName) ?>">
        </label>
        <p>Shown on the demo card only. Leave blank to use the original name.</p>
      </section>
      <?php foreach($roles as $role=>$title): ?>
      <section class="de-block">
        <div class="de-row">
          <h2><span class="de-icon">
          <svg viewBox="0 0 24 24" aria-hidden="true">
          <?php if ($role==='user'): ?><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a6 6 0 016-6h4a6 6 0 016 6v2"/>
          <?php else: ?><path d="M12 2 3 6v5q0 7 9 11 9-4 9-11V6Z M8 12l3 3 5-6"/><?php endif ?>
          </svg></span><?= $title ?></h2>
          <?php if (!$error && isset($demo[$role])): ?>
          <a class="de-test" href="<?= clean($demo[$role]['url']) ?>" target="_blank" rel="noopener noreferrer">Test saved link ↗</a>
          <?php endif ?>
        </div>
        <div class="de-inputs">
        <?php foreach($fields[$role] as $field=>$name): ?>
          <label class="<?= $field==='url'||$field==='label'?'de-wide':'' ?>"><?= $role==='admin' && $field==='url'?'Admin login link':$name ?>
          <input class="form-control" type="<?= $field==='url'?'url':'text' ?>" name="<?= $role ?>[<?= $field ?>]" maxlength="<?= $field==='url'?2048:($field==='label'?32:128) ?>" placeholder="<?= $field==='label'?$title:($field==='url'?'https://example.com/'.($role==='admin'?'admin':''):'Optional') ?>" value="<?= clean($demo[$role][$field]??'') ?>"></label>
        <?php endforeach ?>
        </div>
        <?php if ($role==='admin'): ?><p class="de-notice">These details are public. Use a limited demo account and never enter your store password.</p><?php endif ?>
      </section>
      <?php endforeach ?>
    </div>
    <aside class="de-preview">
      <div class="de-block">
        <div class="de-row"><h2>Demo preview</h2><span class="de-tag">Draft</span></div>
        <div class="de-cover"><span>&lt;/&gt;</span><img hidden alt="" referrerpolicy="no-referrer"></div>
        <h3 data-default-name="<?= clean($products[$id]['title']) ?>"><?= clean($displayName !== '' ? $displayName : $products[$id]['title']) ?></h3>
        <label>Preview image URL <small>Optional</small>
          <input type="url" class="form-control" name="preview" maxlength="2048" placeholder="https://example.com/image.png" value="<?= clean($preview) ?>">
        </label>
        <p hidden class="de-image-error">Preview unavailable. Check the image URL.</p>
        <div class="de-buttons" aria-label="Demo button preview">
          <span data-role="user">User Demo</span><span data-role="admin">Admin Demo</span>
        </div>
        <p class="de-empty">Add a demo link to preview its button.</p>
      </div>
      <div class="de-save">
        <button type="submit" class="btn btn-primary btn-block">Save demos</button>
        <p>To remove a demo, clear all fields in its section and save.</p>
      </div>
    </aside>
  </form>
  <script src="<?= SITE_URL ?>/admin/assets/demos.js?v=<?= filemtime(__DIR__.'/assets/demos.js') ?>" defer></script>
  <?php endif ?>
</section>
<?php require __DIR__.'/includes/admin_footer.php'; ?>
