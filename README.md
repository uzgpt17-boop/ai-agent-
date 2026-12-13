# AI Agent Office — Ultimate

A universal multi-agent workspace built with Next.js and the Vercel AI SDK.

## Included
- Ten specialised agent roles coordinated by AI Director.
- Automatic task routing to up to three specialists, followed by a Director synthesis.
- Server-side Vercel AI Gateway model calls.
- PDF, DOCX, XLSX, XLS, CSV, TXT and Markdown text extraction (8 MB per file).
- Chat and task history stored in browser storage in this first release.
- Server-side file processing, type/size validation and request throttling.

## AI Gateway
Production deployments use Vercel's deployment OIDC authentication when available; no provider secret is placed in browser code. Default model: `google/gemini-3.1-flash-lite`. Set `AI_GATEWAY_MODEL` in Vercel project environment variables to select another model. Model inference is metered at the provider/model rates. It is not unlimited or guaranteed to be free.

For local development:
```bash
npm install
npm run dev
```
Use the Vercel CLI OIDC workflow or a local `AI_GATEWAY_API_KEY` for local AI requests.

## Supabase
Supabase is not connected to an existing project. The first release uses browser storage for chats/tasks and does not retain uploaded originals. A separate Supabase project is needed for accounts, cross-device history, persistent task state and private file storage. Never expose a service-role key as a public environment variable.

## Security
- Uploaded documents are treated as untrusted source data.
- Uploaded executable files are not run.
- Files are parsed in memory and are not retained by the upload API.
- Model requests are made server-side.
- Per-IP in-memory throttling is a basic safeguard; production should use a distributed rate limiter.
