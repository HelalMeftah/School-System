import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, api } from './api'
afterEach(()=>vi.unstubAllGlobals())
describe('api client',()=>{
  it('sends credentials cookie and parses data',async()=>{
    const fetchMock=vi.fn().mockResolvedValue(new Response(JSON.stringify({data:{id:1,name:'مدير',email:'a@b.edu',role:'school_admin',school:'مدرسة'}}),{status:200}))
    vi.stubGlobal('fetch',fetchMock)
    await expect(api.me()).resolves.toMatchObject({role:'school_admin'})
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({credentials:'include'})
  })
  it('reports server unavailable in Arabic, no fake fallback',async()=>{
    vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new TypeError('down')))
    await expect(api.students()).rejects.toThrow('تعذر الاتصال بخادم مدار المحلي')
  })
  it('preserves server error messages and HTTP status codes',async()=>{
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(JSON.stringify({error:'محاولات دخول كثيرة.'}),{status:429})))
    await expect(api.login('admin@madar.edu','wrong')).rejects.toMatchObject({name:'ApiError',status:429,message:'محاولات دخول كثيرة.'})
  })
  it('returns a typed ApiError for connection failures',async()=>{
    vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new TypeError('offline')))
    await expect(api.setupStatus()).rejects.toBeInstanceOf(ApiError)
    await expect(api.setupStatus()).rejects.toMatchObject({status:0})
  })
})
