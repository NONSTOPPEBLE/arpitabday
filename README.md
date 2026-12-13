# Private Birthday Surprise

A mobile-first birthday experience with a localhost preview and an optional
GitHub Pages + Supabase setup. The online version keeps birthday text and photos out
of the website bundle and GitHub repository.

## Run the local preview

Requires Node.js 20.19 or newer.

1. Set a passcode in the ignored `.env.local` file:

   ```env
   PREVIEW_PASSCODE=choose-a-private-passcode
   ```

2. Install dependencies and start the local server:

   ```powershell
   npm install
   npm run dev
   ```

3. Open <http://127.0.0.1:5173>.

The local passcode is checked by the Node server. Do not expose this local
server to the internet.

## Optional online setup

GitHub Pages hosts the frontend; Supabase Auth, a private Storage bucket, and
row-level security protect the birthday content. The Supabase free plan
currently includes 1 GB of file storage, but pauses projects after a week of
inactivity. Firebase Storage is not used by this setup.

1. In Supabase **Authentication → Providers**, keep Email enabled and email
   confirmation turned on. This site uses email magic links. Set the Site URL
   and allowed redirect URL to `https://nonstoppeble.github.io/arpitabday/`.
2. Add these values to the ignored `.env.local` file. Create the approved
   email accounts in Supabase Auth before sign-in; the site requests links only
   for those accounts, and new-user sign-up is disabled after setup:

   ```env
   VITE_BIRTHDAY_AUTH_MODE=supabase
   VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
   ```

   Configure the branded **Confirm sign up** and **Magic link or OTP** templates
   under Supabase Auth → Emails. For reliable delivery, use custom SMTP and keep
   its credentials in Supabase settings, never in this repository.

3. In `supabase/schema.sql`, replace the two example email placeholders in
   `is_birthday_email_allowed` with the invited addresses in the Supabase SQL
   Editor, then run the SQL. Keep real email addresses out of this public
   repository; the placeholders deny access until replaced.
4. Generate the private content import files on this computer:

   ```powershell
   npm run prepare:supabase-content
   ```

   The ignored `private-data/` folder will contain a SQL insert file and a
   manifest of the display photos. Upload those listed files to the
   `birthday-private` bucket under the `photos/` folder, then run the generated
   SQL in Supabase's SQL Editor.
5. In the GitHub repository's **Settings → Secrets and variables → Actions →
   Secrets**, add `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Set the
   repository's Pages source to **GitHub Actions**. The workflow consumes these
   secrets during the frontend build and deploys to
   `https://nonstoppeble.github.io/arpitabday/`.
6. In Supabase Auth URL Configuration, add
   `https://nonstoppeble.github.io/arpitabday/` to the allowed redirect URLs.

The Supabase URL and publishable key are intended for browser use; Supabase
policies provide the security boundary. GitHub Actions Secrets keep their
values out of the repository and workflow logs, but Vite embeds `VITE_`
variables into the built JavaScript, where site visitors can see them. This is
expected for the publishable key. Never add a Supabase service-role/secret key
to GitHub Actions, a `VITE_` variable, or the website bundle. Do not make the
bucket public or create public photo URLs.

**Online publishing is not complete until the recipient email policy and private
bucket are verified and the GitHub Actions deployment succeeds. Confirm the
intended email address is the only account allowed to read the content and
photos before sharing the site.**

## Privacy and local assets

- `private-media/`, `private-data/`, `.env.local`, and
  `server/birthdayContent.js` are excluded from Git and Pages builds.
- The Supabase preparation script reads the local content module and writes
  generated personal data only into the ignored `private-data/` folder.
- The supplied music file is local-only and is not included in the online
  build. After sign-in, the hosted site offers the official YouTube video in a
  floating music player. It loads only when opened; use the YouTube controls to
  play or pause. Browser autoplay rules may require pressing Play.
- Anyone who can access the computer or its project files can still read local
  content. Online authorization prevents other accounts from fetching it; it
  cannot prevent the intended recipient from saving or sharing what she sees.

## Optional local Docker preview

The Docker image excludes the private content module, photos, and local music.
Docker Compose mounts the private content and photos at runtime, so the image
does not contain them. This setup binds to localhost and is not a public hosting
configuration.

```powershell
docker compose --env-file .env.local up --build
```

Open <http://127.0.0.1:8080>. Stop it with:

```powershell
docker compose down
```

## Photos and music

The 15 supplied photos remain under `private-media/`; the photo-heart intro
uses the photos along the outline, and tapping one opens the local zoom view.
The supplied music file stays beside `package.json`, is not added to public
assets, and is omitted from online builds. The hosted version embeds the
official YouTube video instead of rehosting the commercial recording.

## Motion

The background uses a procedural Three.js moon-and-orbit scene with slow camera
drift. Anime.js choreographs the unlock, story transitions, slideshow changes,
and gallery reveals. Motion is reduced when the device requests
`prefers-reduced-motion`.
