const MB=1024*1024
async function responseData(response){
  const data=await response.json().catch(()=>null)
  if(!response.ok||!data)throw Error(response.status===413?'Images are too large. Choose smaller images.':data?.msg||'Could not submit. Check your connection and retry.')
  return data
}

export async function submitListing(form,cache,progress){
  const data=new FormData(form)
  const file=data.get('product_file')
  data.delete('product_file')
  const gallery=data.getAll('gallery_images[]').filter(f=>f.size)
  const images=[data.get('image'),...gallery].filter(f=>f?.size)
  if(gallery.length>5)throw Error('Select up to 5 gallery screenshots.')
  if(images.some(f=>!/[.](png|jpe?g|webp|gif)$/i.test(f.name)))throw Error('Use JPG, PNG, GIF or WebP images.')
  if(images.reduce((n,f)=>n+f.size,0)>4*MB)throw Error('Thumbnail and gallery images must total 4 MB or less.')
  if(file){
    if(!file.size||file.size>300*MB)throw Error('Select a non-empty product file up to 300 MB.')
    if(cache.current?.file!==file){
      progress('Preparing upload…')
      const ticket=await responseData(await fetch('/api/seller-upload',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({csrf_token:data.get('csrf_token'),filename:file.name,size:file.size})}))
      try{
        const {put}=await import('@vercel/blob/client')
        const blob=await put(ticket.pathname,file,{access:'private',token:ticket.token,contentType:'application/octet-stream',multipart:file.size>5*MB,
          onUploadProgress:({percentage})=>progress('Uploading '+Math.round(percentage)+'%')})
        if(blob.pathname!==ticket.pathname)throw Error()
        cache.current={file,name:blob.pathname.split('/').pop()}
      }catch{throw Error('Product file upload failed. Check your connection and retry.')}
    }
    data.set('uploaded_product',cache.current.name)
    data.set('uploaded_size',String(file.size))
  }
  progress('Submitting…')
  const result=await responseData(await fetch(form.action,{method:'POST',headers:{'X-Seller-Form':'1'},body:data}))
  if(!result.ok)throw Error(result.msg||'Unable to submit this product.')
  location.assign('/dashboard.php?tab=listings')
}

