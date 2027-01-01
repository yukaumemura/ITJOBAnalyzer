import { env } from 'cloudflare:workers'
import { marketReport } from '../../../lib/market-report.mjs'

export const dynamic = 'force-dynamic'
export function GET(request: Request){return marketReport(request,env.BUCKET)}
export function POST(request: Request){return marketReport(request,env.BUCKET)}
