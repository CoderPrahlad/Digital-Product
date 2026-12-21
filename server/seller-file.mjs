import {head} from '@vercel/blob'
export const productLimit=300*1024*1024
export async function sellerFile(seller,name,size){
  if(!name.startsWith('s'+seller+'_')||!/^s[0-9]+_[a-f0-9]{32}\.[a-zA-Z0-9_-]{1,32}$/.test(name))return null
  if(!Number.isSafeInteger(size)||size<1||size>productLimit)return null
  const path='secure_downloads/'+name
  const blob=await head(path)
  return blob.pathname===path&&blob.size===size?name:null
}

