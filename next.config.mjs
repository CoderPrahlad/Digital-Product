export default {
  poweredByHeader:false,devIndicators:false,
  async rewrites(){
    return {beforeFiles:[
      {source:'/staff-demo.php',destination:'/api/demo-thumbnail'},
      {source:'/admin/download_file.php',destination:'/api/assets'},
      {source:'/index.php',destination:'/'},
      {source:'/admin',destination:'/admin/dashboard.php'},
      {source:'/auth/google_callback.php',destination:'/api/google'},
      ...['logout','account-action','staff-login','staff-category','admin/dashboard_chart','admin/logout','unsubscribe','download','sitemap'].map(path=>({source:'/'+path+'.php',destination:'/api/actions?op='+path})),
    ],afterFiles:[{source:'/uploads/products/:name',destination:'/api/assets?name=:name'}],fallback:[]}
  }
}
