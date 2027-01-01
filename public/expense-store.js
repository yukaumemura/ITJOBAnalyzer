export const localTrial=false
export const fileLimit=1024*1024
export async function expenseCall(request){
 const response=await fetch('/api/expenses',{method:'POST',headers:{'Content-Type':'application/json','x-itja-request':'expenses'},body:JSON.stringify(request)})
 if(!response.headers.get('content-type')?.includes('application/json'))throw Object.assign(Error('ログイン状態をご確認ください。'),{status:401})
 const out=await response.json()
 if(!response.ok)throw Object.assign(Error(out.message||'申請を更新できませんでした。'),{status:response.status})
 return out
}
