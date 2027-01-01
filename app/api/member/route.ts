import { env } from 'cloudflare:workers'
import { memberRequest } from '../../../lib/members.mjs'

export const dynamic = 'force-dynamic'
async function handle(request: Request) {
  const preview = import.meta.env.DEV && ['127.0.0.1','localhost','terminal.local'].includes(new URL(request.url).hostname)
  return memberRequest(request, env.DB, preview, env.ITJA_SITE_ADMIN_EMAIL)
}
export async function GET(request: Request) { return handle(request) }
export async function POST(request: Request) { return handle(request) }
