import {env} from 'cloudflare:workers'
import {chappyRequest} from '../../../lib/chappy.mjs'
export const dynamic='force-dynamic'
function run(req:Request){
  const preview=import.meta.env.DEV&&['localhost','127.0.0.1','terminal.local'].includes(new URL(req.url).hostname)
  return chappyRequest(req,env.OPENAI_API_KEY,preview)
}
export function GET(req:Request){return run(req)}
export function POST(req:Request){return run(req)}
