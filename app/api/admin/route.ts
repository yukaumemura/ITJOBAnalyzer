import {env} from 'cloudflare:workers'
import {adminRequest} from '../../../lib/admin-access.mjs'

export const dynamic = 'force-dynamic'
function handle(request:Request){
  const preview = import.meta.env.DEV && ['127.0.0.1','localhost','terminal.local'].includes(new URL(request.url).hostname)
  return adminRequest(request,env.DB,preview,env.ITJA_SITE_ADMIN_EMAIL)
}
export function GET(request:Request){return handle(request)}
export function POST(request:Request){return handle(request)}
