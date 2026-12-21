// Never route arbitrary PHP files, config directories or private downloads.
export const routes=[
  '404.php','checkout.php','dashboard.php','download.php','logout.php','reset_password.php',
  'sitemap.php','success.php','unsubscribe.php','usdt_checkout.php','wishlist.php',
  'auth/google_callback.php','pay/watchpays_webhook.php',
  ...['analytics','categories','coupons','dashboard','dashboard_chart','demos','download_file',
  'gateways','index','login','logout','marketplace','messages','newsletter','orders','payouts',
  'products','reviews','settings','users','user_view'].map(s=>'admin/'+s+'.php'),
  ...['create_razorpay_order','create_usdt_order','create_watchpays_order','get_usdt_rate',
  'newsletter_subscribe','submit_manual','submit_review','submit_usdt','validate_coupon',
  'verify_payment','wishlist'].map(s=>'api/'+s+'.php')
]
