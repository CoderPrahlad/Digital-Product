# Digital Product ko Vercel par deploy kaise karein

## Vercel build settings

| Setting | Value |
| --- | --- |
| GitHub repository | [CoderPrahlad/Digital-Product](https://github.com/CoderPrahlad/Digital-Product) |
| Production branch | `main` |
| Framework Preset | Next.js |
| Root Directory | `./` (jahan package.json hai) |
| Node.js | 22.x |
| Install Command | `npm ci` |
| Build Command | `npm run build` |
| Output Directory | Framework default rehne dein |
| Start Command | Khali rakhein |

`npm run build` se `next build --webpack` chalta hai. `npm start` aur `npm run dev` local XAMPP setup ke liye hain. Ye launcher sirf localhost par chalta hai.

**Pehle ye samjhein** — Vercel par Next.js chalega. Login, sessions, checkout aur downloads ke liye alag PHP server chahiye. Next.js aur PHP dono ko same hosted MySQL database ka access chahiye. Sirf GitHub import se build pass ho sakta hai, lekin store chalane ke liye neeche ke steps zaroori hain.

## 1. Database aur PHP backend taiyar karein

1. Hosted MySQL par project ka schema aur zaroori data apne backup se import karein. SQL snapshot GitHub mein nahi hai. Existing live tables overwrite na karein.
2. PHP host par PDO MySQL, mbstring, curl aur Argon2id support enable karein. Repository root se chalayein.

   ```sh
   cd backend
   composer install --no-dev --optimize-autoloader
   ```

3. PHP-FPM aur web server ko aise configure karein ki requests `backend/router.php` ki allowed routes se hi serve hon. Poore backend folder ko public na karein. HTTPS gateway se Vercel ko access dein, including `/context.php`, form actions aur uploads. Internal endpoints ko direct public access se protect karein. Server-side fetch aur Next.js rewrites dono ke liye gateway access verify karein.
4. `backend/uploads` aur `backend/secure_downloads` ke liye persistent storage lagayein. Existing files alag se transfer karein. Private downloads aur payment proofs ko direct public access na dein.
5. PHP host ke environment settings mein neeche ki values set karein. Private file use kar rahe hain to [backend/config/.env.example](backend/config/.env.example) se `backend/config/.env` banayein. Example values ko apni actual values se replace karein.

```dotenv
APP_DEBUG=false
STORE_URL=https://shop.example.com
SITE_URL=https://shop.example.com
SITE_NAME=Digital Product
DB_HOST=mysql.example.com
DB_NAME=store_database
DB_USER=store_user
DB_PASS=replace_with_database_password
DOWNLOAD_TOKEN_SECRET=replace_with_private_random_secret
```

`STORE_URL` aur `SITE_URL` mein customer wali website ka URL daalein. Custom domain nahi hai to actual Vercel production URL use karein. Naye store ke liye secret generate karne ka command `php -r "echo bin2hex(random_bytes(32));"` hai. Existing store migrate karte waqt purana secret securely transfer karein taaki existing tokens valid rahein.

Email ke liye SMTP aur MAIL_FROM, payments ke liye Razorpay ya UPI, aur baaki integrations ke liye PHP env template dekhein. Production credentials GitHub, screenshots ya `NEXT_PUBLIC_*` variables mein na daalein.

## 2. Deploy se pehle Next.js database loader ka fix

**Ye change abhi code mein apply nahi hua hai.** [server/db.mjs](server/db.mjs) har connection pool banate waqt local `backend/config/.env` padhta hai. File Git mein ignored hai. Vercel par env variables set karne ke baad bhi pehli DB request par `ENOENT` aa sakta hai.

`connect()` mein `const values={}` se lekar `return mysql.createPool` ke just pehle tak ka code is snippet se replace karein. Existing pool aur uske baad ka code rehne dein.

```js
  const values = {}
  const keys = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASS']
  if (!process.env.VERCEL && keys.some(key => process.env[key] === undefined)) {
    const file = readFileSync('backend/config/.env', 'utf8')
    for (const line of file.split(/\r?\n/)) {
      const match = line.match(/^(DB_[A-Z]+)\s*=\s*(.*)$/)
      if (!match) continue
      const [, key, raw] = match
      values[key] = raw.startsWith('"') ? JSON.parse(raw) : raw.replace(/^'|'$/g, '')
    }
  }
  for (const key of keys) {
    values[key] = process.env[key] ?? values[key]
    if (values[key] === undefined) throw new Error('Missing ' + key)
  }
```

Is change ko test karke GitHub par push karein. Current MySQL clients default port 3306 assume karte hain. Hosted DB ke liye provider ki TLS/CA aur networking settings dono clients mein configure karein. Custom port ya TLS options ke liye connection code bhi update karna padega. XAMPP ko internet par expose na karein.

## 3. GitHub se Vercel par upload karein

1. [Vercel New Project](https://vercel.com/new) par GitHub se login karein.
2. Import Git Repository mein `CoderPrahlad/Digital-Product` select karke **Import** karein. Repo na dikhe to GitHub integration mein is repo ka access enable karein.
3. Upar wali table ke hisaab se framework aur commands set karein.
4. **Environment Variables** mein Production ke liye har key aur uski value alag add karein. Ye sample hai.

   ```dotenv
   BACKEND_URL=https://api.example.com
   DB_HOST=mysql.example.com
   DB_NAME=store_database
   DB_USER=store_user
   DB_PASS=replace_with_database_password
   ```

   `BACKEND_URL` mein PHP gateway ka HTTPS origin daalein, end mein slash ya `/context.php` na lagayein. Localhost use na karein. Preview ke liye alag test database aur backend use karein.

5. **Deploy** dabayein. Production URL milne ke baad PHP host par dono store URLs confirm karein. Aage env badalne par **Settings → Environment Variables** mein save karke **Deployments → Redeploy** karein. Backend URL build ke waqt bhi use hota hai.

## 4. Live store check karein

- Home, search, product images aur `/api/catalog` check karein.
- Login ke baad dashboard refresh karein. Session bana rehna chahiye.
- Test account se sandbox checkout aur authorized download verify karein.
- `Store session service unavailable` aaye to PHP gateway, cookies aur `/context.php` ke response ko check karein.
- Database error par Vercel runtime logs, DB access rules, TLS aur env names check karein. Logs share karne se pehle secrets hata dein.

Local verification ke liye repository root mein `npm ci`, `npm test` aur `npm run build` isi order mein chalayein.

Vercel ke official guides mein [Git deployment](https://vercel.com/docs/git), [build settings](https://vercel.com/docs/builds/configure-a-build), [environment variables](https://vercel.com/docs/environment-variables) aur [runtimes](https://vercel.com/docs/functions/runtimes) ki details hain.
