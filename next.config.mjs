import {buildStyles} from './server/styles.mjs'
const actions=['account-action','staff-login','staff-category','staff-demo','staff-product','logout','download','unsubscribe','sitemap','admin/dashboard_chart','admin/download_file','admin/logout','admin/manage','auth/google_callback','pay/watchpays_webhook']
export default phase=>({
  env:phase==='phase-production-build'?buildStyles():{},
  async headers(){
    return [{source:'/store-static/:name.woff2',headers:[{key:'Cache-Control',value:'public, max-age=31536000, immutable'}]},
      {source:'/store-static/:name.css',headers:[{key:'Cache-Control',value:'public, max-age=31536000, immutable'}]}]
  },
  outputFileTracingExcludes:{'/*':['./backend/**']},
  poweredByHeader:false,devIndicators:false,
  serverExternalPackages:['@node-rs/argon2','formidable'],
  async rewrites(){
    return {beforeFiles:[
      ...['wishlist','submit_review','get_usdt_rate','newsletter_subscribe','validate_coupon','create_razorpay_order','create_watchpays_order','create_usdt_order','submit_usdt','submit_manual','verify_payment'].map(name=>({source:'/api/'+name+'.php',destination:'/api/store/'+name})),
      ...actions.map(name=>({source:'/'+name.replace(/^admin\//,'coder/')+'.php',destination:'/api/store/'+name.replace('/','-')})),
      {source:'/uploads/:folder/:image',destination:'/api/store/media/:folder/:image'},
      {source:'/index.php',destination:'/'},
      ...['/coder','/coder/index.php'].map(source=>({source,destination:'/coder/dashboard.php'}))
    ],afterFiles:[],fallback:[]}
  }
})
