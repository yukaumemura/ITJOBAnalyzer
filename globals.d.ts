interface CloudflareEnv { DB: D1Database; BUCKET: R2Bucket; OPENAI_API_KEY?: string; ITJA_EXPENSE_KEY?: string; ITJA_SITE_ADMIN_EMAIL?: string }
declare module '*.html?raw' { const value: string; export default value }
interface ImportMeta { readonly env: { readonly DEV: boolean } }
declare namespace Cloudflare { interface Env extends CloudflareEnv {} }
