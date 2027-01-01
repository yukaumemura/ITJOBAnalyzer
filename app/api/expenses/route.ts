import {env} from 'cloudflare:workers'
import {expenseRequest} from '../../../lib/expenses.mjs'
export const dynamic='force-dynamic'
export function POST(request:Request){
 const preview=import.meta.env.DEV&&['127.0.0.1','localhost','terminal.local'].includes(new URL(request.url).hostname)
 return expenseRequest(request,env.DB,env.BUCKET,env.ITJA_EXPENSE_KEY,preview,env.ITJA_SITE_ADMIN_EMAIL)
}
