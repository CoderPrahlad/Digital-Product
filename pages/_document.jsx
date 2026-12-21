import Document,{Html,Head,Main,NextScript} from 'next/document'
export default class StoreDocument extends Document { render(){
  const {section}=this.props.__NEXT_DATA__.props.pageProps
  return <Html lang="en"><Head>
    {!section&&process.env.STORE_BODY_FONT&&<>
      <link rel="preload" href={process.env.STORE_BODY_FONT} as="font" type="font/woff2" crossOrigin="anonymous"/>
      <link rel="preload" href={process.env.STORE_TITLE_FONT} as="font" type="font/woff2" crossOrigin="anonymous"/>
    </>}
    <link rel="icon" href="/assets/img/favicon.svg"/>
    {!section&&<script dangerouslySetInnerHTML={{__html:"try{if(localStorage.theme==='light')document.documentElement.dataset.theme='light'}catch{}"}}/>}
  </Head><body data-page={section} className={section?"store-admin":["home","demo"].includes(this.props.__NEXT_DATA__.props.pageProps.view)?"store-home":undefined}><Main/><NextScript/></body></Html>
}}
