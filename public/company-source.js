export async function getCompanyListings(){
 const response=await fetch('/api/work?role=sales&board=markets',{cache:'no-store'})
 if(response.status===423||response.status===401||response.status===403)return []
 if(!response.ok)throw Error('取得できませんでした')
 return (await response.json()).items||[]
}
