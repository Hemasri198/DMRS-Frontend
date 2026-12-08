<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Digital Manuscript Review System

## Run Locally

**Prerequisites:** Node.js 20.19+ (or 22.12+).

1. Install dependencies with `npm install`.
2. Run `npm run dev` (or `npm start`).
3. Open `http://localhost:3000`.

The Express backend and Vite frontend run together on the same origin. Use this
URL for sign-in and sign-up; running Vite or `vite preview` by itself does not
start the authentication API.

Set `GEMINI_API_KEY` in `.env.local` only if you use the Gemini-powered features.
