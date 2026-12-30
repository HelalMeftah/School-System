import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from './api'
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
})
