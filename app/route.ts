import { chatGPTSignInPath, chatGPTSignOutPath } from './chatgpt-auth'
import document from './home.html?raw'

export const dynamic = 'force-dynamic'

export async function GET() {
  const html = document
    .replace('%%MEMBER_LOGIN%%', chatGPTSignInPath('/?page=member'))
    .replace('%%MEMBER_LOGOUT%%', chatGPTSignOutPath('/?page=login'))
  return new Response(html, {
    headers: {
      'Content-Type':'text/html; charset=utf-8',
      'Cache-Control':'no-cache',
      'X-Content-Type-Options':'nosniff',
      'Referrer-Policy':'same-origin'
    }
  })
}
