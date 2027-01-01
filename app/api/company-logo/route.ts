import { env } from 'cloudflare:workers'
import { logoRequest } from '../../../lib/company-logo.mjs'
import { withPageAccess } from '../../../lib/member-access.mjs'
export const dynamic = 'force-dynamic'
function run(request: Request){
  const preview=import.meta.env.DEV && ['127.0.0.1','localhost','terminal.local'].includes(new URL(request.url).hostname)
  return withPageAccess(request,env.DB,preview,()=>logoRequest(request,env.DB,env.BUCKET,preview))
}
export function GET(request: Request){return run(request)}
export function POST(request: Request){return run(request)}
