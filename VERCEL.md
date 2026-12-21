# Next.js store ko Vercel par deploy karein

Is version mein PHP server ya BACKEND_URL ki zaroorat nahi hai. Purane .php links ko Next.js handle karta hai.

## Database

- Existing store ke liye [migration.sql](migration.sql) ek baar hosted MySQL mein run karein. Ye sessions, checkout tracking aur ID sequences ke liye 3 tables banata hai.
- Naye blank database ke liye pehle [schema.sql](schema.sql), phir migration.sql import karein. Schema mein store data ya passwords nahi hain.
- Naye database par pehla admin banane ke liye trusted terminal mein DB variables, ADMIN_USERNAME aur ADMIN_PASSWORD set karke `node scripts/create-admin.mjs` chalayein. Password kam se kam 12 characters ka ho. Admin credentials Vercel par save karne ki zaroorat nahi hai.

## GitHub import

1. [Vercel New Project](https://vercel.com/new) par CoderPrahlad/Digital-Product import karein. Existing project mein usi repo ki main branch connect karein.
2. Framework Next.js, root ./ aur Node 22.x select karein. Install command `npm ci`, build command `npm run build` aur output directory default rakhein. Vercel par start command khali rakhein.
3. Settings → Environment Variables mein [template](.env.example) ke hisaab se production values daalein. Private .env.vercel ko import bhi kar sakte hain. Is file ko Git mein add na karein.
4. STORE_URL mein actual production origin daalein, jaise https://shop.example.com. Login aur checkout usi origin se karein. Preview ke liye alag test database aur URL use karein.
5. Private Vercel Blob store connect karein. BLOB_READ_WRITE_TOKEN server par available hona chahiye. Purani images ko products/, payment screenshots ko proofs/ aur private files ko secure_downloads/ mein original filenames se copy karein. Upload limit 4 MiB per request hai.
6. Deploy karein. Settings badalne ke baad redeploy karein. Home, /api/catalog, login, dashboard, product images aur sandbox checkout verify karein.

## Optional services

- Password recovery aur order delivery ke liye SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS aur MAIL_FROM configure karein.
- Google sign-in ke liye GOOGLE_CLIENT_ID aur GOOGLE_CLIENT_SECRET set karein. Callback path /auth/google_callback.php hai.
- Admin → Gateways mein payment provider configure karein. Live payments se pehle sandbox mein verify karein. UPI, USDT aur unsigned WatchPays callbacks ke liye admin ko actual payment verify karna hoga.
- Customer data, private files aur credentials public GitHub repository mein upload na karein.

Local test ke liye .env.local mein local test DB values aur STORE_URL=http://localhost:3000 set karein. Phir `npm ci`, `npm test` aur `npm run dev` chalayein.
