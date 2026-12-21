import {routes} from './server/routes.mjs'
const backend=process.env.BACKEND_URL || 'http://127.0.0.1:8787'
export default {
  poweredByHeader:false,
  devIndicators:false,
  async rewrites(){
    return {beforeFiles:[
      {source:'/account-action.php',destination:backend+'/dashboard.php'},
      {source:'/staff-login.php',destination:backend+'/admin/login.php'},
      {source:'/staff-category.php',destination:backend+'/admin/categories.php'},
      {source:'/staff-demo.php',destination:backend+'/admin/demos.php'},
      {source:'/staff-product.php',destination:backend+'/admin/products.php'},
      ...routes.filter(p=>!['success.php','reset_password.php','dashboard.php','wishlist.php','admin/dashboard.php','admin/login.php','admin/categories.php','admin/demos.php','admin/products.php'].includes(p)).map(path=>({source:'/'+path,destination:backend+'/'+path})),
      {source:'/admin',destination:backend+'/admin/index.php'},
      {source:'/uploads/:asset*',destination:backend+'/uploads/:asset*'},
      {source:'/index.php',destination:'/'},
    ],afterFiles:[],fallback:[]}
  }
}
