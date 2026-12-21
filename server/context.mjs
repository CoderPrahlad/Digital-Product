export const host=process.env.BACKEND_URL||'http://127.0.0.1:8787'
export async function context(req,res,params={}){
  res.setHeader('Cache-Control','private, no-store')
  const url=new URL('/context.php',host)
  for(const [key,value] of Object.entries(params))if(value)url.searchParams.set(key,value)
  const r=await fetch(url,{headers:{cookie:req.headers.cookie||''},redirect:'error',cache:'no-store'})
  if(!r.ok)throw Error('Store session service unavailable')
  const cookies=r.headers.getSetCookie()
  if(cookies.length)res.setHeader('Set-Cookie',cookies)
  return r.json()
}
