import { createHmac } from 'crypto'
import { lookup } from 'dns'
import https from 'https'
import { BlockList, isIP } from 'net'

const blocked = new BlockList()
for (const [ip, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]] as const) {
  blocked.addSubnet(ip, bits, 'ipv4')
}

export function verifyCode(userId: string) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set')
  return 'roomlet-verify-' + createHmac('sha256', key).update(userId).digest('hex').slice(0, 16)
}

// IPv4 only, checked at connect time so DNS rebinding cannot reach private hosts.
const safeLookup: any = (host: string, opts: any, cb: any) =>
  lookup(host, { family: 4, all: true }, (err, list) => {
    if (err || !list.length || list.some((a) => blocked.check(a.address, 'ipv4'))) return cb(err || new Error('Blocked address'))
    opts.all ? cb(null, list) : cb(null, list[0].address, 4)
  })

export function fetchPage(url: string, hops = 0): Promise<string> {
  return new Promise((resolve, reject) => {
    const u = new URL(url)
    if (u.protocol !== 'https:' || u.port || isIP(u.hostname) || u.hostname.startsWith('[')) return reject(new Error('Only public https links'))
    const req = https.get(u, { lookup: safeLookup, signal: AbortSignal.timeout(8000), headers: { 'user-agent': 'RoomletVerify/1.0' } }, (res) => {
      const status = res.statusCode || 0
      if (status >= 300 && status < 400 && res.headers.location && hops < 3) {
        res.resume()
        try { return resolve(fetchPage(new URL(res.headers.location, u).href, hops + 1)) } catch (e) { return reject(e) }
      }
      if (status !== 200) { res.resume(); return reject(new Error(`Page returned ${status}`)) }
      let body = ''
      res.setEncoding('utf8')
      res.on('data', (c) => { body += c; if (body.length > 1_000_000) { resolve(body); req.destroy() } })
      res.on('end', () => resolve(body))
      res.on('error', reject)
    })
    req.on('error', reject)
  })
}

/** Passes with the user's code on the page, or a rel="me" link back to their profile. */
export function provesOwnership(html: string, profileUrl: string, code: string) {
  if (html.includes(code)) return true
  const norm = (s: string) => s.replace(/\/+$/, '').toLowerCase()
  return (html.match(/<(a|link)\b[^>]*>/gi) || []).some((tag) => {
    const href = tag.match(/\shref=["']([^"']+)["']/i)?.[1]
    const rel = tag.match(/\srel=["']([^"']+)["']/i)?.[1]
    return !!href && norm(href) === norm(profileUrl) && !!rel?.toLowerCase().split(/\s+/).includes('me')
  })
}
