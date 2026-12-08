# S Naim Rahman Photography — Starter

এটি একটি responsive photography community website/PWA starter। Android ফোনের browser থেকেই preview/deploy করা যাবে। এটি production-ready social network নয়; public launch-এর আগে moderation, private-profile access control, notifications এবং security hardening সম্পন্ন করতে হবে।

## কী আছে
- Responsive dark/light UI
- Demo photography feed
- Supabase email/password authentication
- Photo upload (pending moderation)
- Approved photo feed, likes, comments
- Report button
- Basic profile privacy preference UI
- PWA manifest ও offline app-shell cache

## Android ফোন থেকে চালু করার সহজ পথ
1. Chrome-এ `https://supabase.com` খুলে account তৈরি করে New project বানাও।
2. Supabase-এর SQL Editor খুলে `supabase/schema.sql`-এর সম্পূর্ণ SQL paste করে Run করো।
3. Supabase Project Settings → API থেকে Project URL ও anon/public key কপি করো।
4. এই project files GitHub-এ upload করো (GitHub mobile website/app ব্যবহার করা যাবে)।
5. `https://stackblitz.com` খুলে Import from GitHub দিয়ে project খোলো; অথবা browser-based Node environment-এ ZIP extract করো।
6. Project root-এ `.env` নামে file বানাও এবং `.env.example`-এর দুইটি value নিজের Supabase URL/key দিয়ে পূরণ করো।
7. Terminal-এ `npm install` তারপর `npm run dev` চালাও। Preview URL খুলে দেখো।

## Deployment
- GitHub-এ code push করো।
- Vercel বা Netlify-তে GitHub repository import করো।
- Environment Variables-এ `VITE_SUPABASE_URL` এবং `VITE_SUPABASE_ANON_KEY` সেট করো।
- Build command: `npm run build`; output folder: `dist`.
- Deploy হওয়ার পর site URL Android Chrome-এ খুলে menu → Add to Home screen নির্বাচন করো।

## Admin moderation
এই starter-এ user-uploaded photos `pending` status-এ জমা হয়; তাই moderation approval না হওয়া পর্যন্ত public feed-এ আসবে না। Admin approval interface/server function এখনও যোগ করতে হবে। Supabase `service_role` key কখনো frontend বা public repository-তে দেবে না।

## গুরুত্বপূর্ণ সীমাবদ্ধতা
- “Private profile” toggle এখন preference সংরক্ষণ করে; follower approval এবং private media access-এর সম্পূর্ণ RLS/storage protection এখনো implement করা হয়নি। Public launch-এর আগে এটি অবশ্যই যোগ করতে হবে।
- Real-time notifications, secure end-to-end encrypted chat, automatic adult-content detection, ban workflow এবং full offline photo sync এই MVP-তে নেই। এগুলো আলাদা নিরাপদ backend feature হিসেবে পরের ধাপে তৈরি করতে হবে।
- Automatic content detection ভুল করতে পারে; report বা automated flag মানেই automatic permanent ban নয়। Moderator review ও appeal ব্যবস্থা রাখবে।
- Offline mode বর্তমানে app shell cache করে; live database actions internet ছাড়া কাজ করবে না.

## Security checklist before public launch
- Admin role via trusted server-side function only
- Private profile + follower request/approval policies
- Image moderation/scanning and human review queue
- Rate limits, spam controls, block/mute, appeals
- User data deletion/export and privacy policy
- Age-appropriate community rules and consent controls
- E2E messaging audit before advertising messages as encrypted
