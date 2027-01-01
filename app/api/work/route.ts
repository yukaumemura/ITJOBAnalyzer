import { env } from 'cloudflare:workers'
import { workRequest } from '../../../lib/work.mjs'
import { withPageAccess } from '../../../lib/member-access.mjs'
export const dynamic = 'force-dynamic'
function run(request: Request) {
  const preview = import.meta.env.DEV && ['127.0.0.1','localhost','terminal.local'].includes(new URL(request.url).hostname)
  const handle=()=>workRequest(request,env.DB,preview,env.BUCKET,env.ITJA_SITE_ADMIN_EMAIL)
  if(new URL(request.url).searchParams.get('board')==='operator')return handle()
  return withPageAccess(request,env.DB,preview,handle)
}
export function GET(request: Request){return run(request)}
export function POST(request: Request){return run(request)}
