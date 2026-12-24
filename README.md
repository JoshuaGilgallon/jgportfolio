# Portfolio

A small fast personal site with a private `/admin` for managing projects,
writing, publications and contact links.

- **Next.js 16**
- **SQLite via libsql + Drizzle**
- **Auth.js**

## Getting started

```bash
npm install
cp .env.example .env        # then fill it in (see below)
npm run hash-password       # prints ADMIN_PASSWORD_HASH=… for .env
openssl rand -base64 32     # use as AUTH_SECRET
npm run dev                 # migrations run automatically
```

Open <http://localhost:3000/admin> and sign in.

`npm run db:seed` fills an empty database with demo content so you can
see the design. None of it is actually real: delete it from the `/admin` dashboard, or delete
`data/portfolio.db` to start clean.

## Environment

| Variable              | Purpose                                                     |
| --------------------- | ----------------------------------------------------------- |
| `ADMIN_USERNAME`      | The one admin username.                                     |
| `ADMIN_PASSWORD_HASH` | scrypt hash from `npm run hash-password` (don't use plaintext). |
| `AUTH_SECRET`         | Signs the session cookie. 32+ random bytes.                 |
| `DATABASE_URL`        | `file:./data/portfolio.db` locally, `libsql://…` in prod.   |
| `DATABASE_AUTH_TOKEN` | Only for remote libsql/Turso.                               |
| `SITE_URL`            | Public origin, used in share links and link previews. |
| `R2_…`                | Optional, see [Backups](#backups).                          |

## Share links

Every post and project gets a short link when it's created, like `/k7f3`. It's
in the entry's settings in `/admin` and behind the Share button on its page.
A link follows its entry if the slug changes, and is never reused.

## Security

- Passwords are stored as a salted scrypt hash.
- Sign-in is rate limited per address, with a shared limit for browsers that have never signed in.
  A browser that has signed in before has its own limit, so someone guessing passwords can't lock you out of it.
  Restarting the server clears every limit.
- Sessions are encrypted HTTP-only JWT cookies. They end after 8 hours without a visit, or 24 hours after signing in.
- Signing out also stops any copy of that session's cookie. The list of signed out sessions is in memory, so after
  a restart a copy could work again until its 24 hours are up. Changing `ADMIN_PASSWORD_HASH` ends every session.
- Sign-ins, failed attempts and blocked attempts are logged with their address (look for `[auth]`).
- Forgot the password? Run `npm run hash-password`, set the new `ADMIN_PASSWORD_HASH` and restart.
- `proxy.ts` redirects signed-out visitors away from `/admin` and onto the main site.
- Input is validated with zod. URLs must be `https://` (or `mailto:` for
  links), and Markdown is rendered without using HTML.

## Backups

After every save, delete, restore or reorder in `/admin`, the whole database (images and
older versions included) is copied to a Cloudflare R2 bucket as a gzipped SQLite
file. The save doesn't wait for it, and the admin's top bar shows how the last one went.

1. Create an R2 bucket and leave public access off, since drafts are in the database.
2. On the R2 overview page, next to API Tokens, choose Manage and create a token with **Object Read & Write** for that bucket only.
3. Set these where the site runs, then restart it:

| Variable               | Purpose                                                              |
| ---------------------- | -------------------------------------------------------------------- |
| `R2_ENDPOINT`          | `https://<account id>.r2.cloudflarestorage.com`, or the bucket's own regional one. |
| `R2_BUCKET`            | The bucket's name.                                                   |
| `R2_ACCESS_KEY_ID`     | From the token.                                                      |
| `R2_SECRET_ACCESS_KEY` | From the token, only shown once.                                     |
| `R2_PREFIX`            | Folder in the bucket, `portfolio` by default. Give each copy of the site its own, or they'll clear out each other's backups. |
| `R2_KEEP`              | 30 by default: the latest 30 backups, plus the last one from each of the latest 30 days with any. Older ones are deleted. |

To restore, run this where the site runs:

```bash
npm run db:restore              # lists the backups
npm run db:restore -- latest    # or a name from the list
```

It replaces the whole database, after backing up what was there. Restart the site
afterwards. `.env` isn't part of the backup, so keep a copy of that yourself.

## Visitor stats

`/admin/stats` shows views per page and where visits came from. A visit is
counted by `POST /api/seen` as a daily total per page and source: no cookies,
and no addresses, ids or browser details are stored. A page counts once per
visit, and opening `/admin` in a browser stops that browser being counted
until it's switched back on under Stats. Add `?ref=name` to a link to see
visits from it by name.

## Deploying

The site needs a Node server (`npm run build && npm start`) and a database
that persists. On a VPS or container, the default SQLite file works if
`data/` is on a persistent volume. On serverless hosts (e.g. Vercel), use
Turso: set `DATABASE_URL=libsql://…` and `DATABASE_AUTH_TOKEN`.
Migrations run before every build.

Edits from `/admin` appear immediately. Next.js keeps tag invalidations in
memory, though, so a page nobody has opened since an edit could show the old
version after a restart. Every page refreshes in the background every 10
minutes (the `content` profile in `next.config.ts`), which caps that.

## Design notes

I will publish something about this on my website soon and then put the link here.
