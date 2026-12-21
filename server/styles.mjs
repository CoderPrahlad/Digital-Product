import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

export function buildStyles(){
  const dir='public/store-static'
  mkdirSync(dir,{recursive:true})
  function asset(name,content,ext){
    const hash=createHash('sha256').update(content).digest('hex').slice(0,16)
    const path='/store-static/'+name+'-'+hash+'.'+ext
    writeFileSync('public'+path,content)
    return path
  }
  function font(name){
    const src='node_modules/@fontsource-variable/'+name
    copyFileSync(src+'/LICENSE',dir+'/'+name+'-license.txt')
    return asset(name,readFileSync(src+'/files/'+name+'-latin-wght-normal.woff2'),'woff2')
  }
  const inter=font('inter'),space=font('space-grotesk')
  const faces=[
    '@font-face{font-family:Inter;font-weight:300 900;font-display:swap;src:url('+inter+') format("woff2")}',
    '@font-face{font-family:"Space Grotesk";font-weight:400 700;font-display:swap;src:url('+space+') format("woff2")}'
  ].join('\n')
  const css=file=>readFileSync('public/'+file+'.css','utf8').replace(/@import url\('https:\/\/fonts\.googleapis\.com[^']*'\);/g,'').replaceAll('url(code-laptop.svg)','url(/assets/css/code-laptop.svg)')
  const base=[faces,css('assets/css/style'),css('newsletter'),css('react')].join('\n')
  const cards=[css('assets/css/store-cards'),css('assets/css/store-light')].join('\n')
  return {
    STORE_BODY_FONT:inter,STORE_TITLE_FONT:space,
    STORE_BASE_CSS:asset('base',base,'css'),
    STORE_LIST_CSS:asset('listing',css('assets/css/storefront')+'\n'+cards,'css'),
    STORE_CARD_CSS:asset('cards',cards,'css')
  }
}
