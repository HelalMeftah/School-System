import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LoginScreen } from './login-screen'
import { useAuthStore } from '../../stores/auth-store'
afterEach(()=>{useAuthStore.getState().setUser(null);cleanup();vi.unstubAllGlobals()})
function mockFetch(needsSetup:boolean){
  vi.stubGlobal('fetch',vi.fn().mockImplementation(async(url:string)=>{
    if(String(url).includes('setup-status'))return new Response(JSON.stringify({needsSetup}),{status:200})
    return new Response(JSON.stringify({data:{id:1,name:'مدير',email:'admin@school.edu',role:'school_admin',school:'مدرسة'}}),{status:200})
  }))
}
describe('LoginScreen',()=>{
  it('shows first-admin setup when no users exist',async()=>{
    mockFetch(true);render(<LoginScreen/>)
    expect(await screen.findByText('إنشاء حساب المدير')).toBeInTheDocument()
    expect(screen.getByLabelText('اسم المؤسسة / المدرسة')).toBeInTheDocument()
    expect(screen.getByLabelText('البريد الإلكتروني')).toHaveValue('')
  })
  it('blocks first-admin setup when the password confirmation does not match',async()=>{
    mockFetch(true);render(<LoginScreen/>)
    expect(await screen.findByText('إنشاء حساب المدير')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('اسم المؤسسة / المدرسة'),{target:{value:'مدرسة مدار'}})
    fireEvent.change(screen.getByLabelText('اسم المدير'),{target:{value:'مدير مدار'}})
    fireEvent.change(screen.getByLabelText('البريد الإلكتروني'),{target:{value:'admin@madar.edu'}})
    fireEvent.change(screen.getByLabelText('كلمة المرور'),{target:{value:'strong-password-123'}})
    fireEvent.change(screen.getByLabelText('تأكيد كلمة المرور'),{target:{value:'different-password'}})
    fireEvent.click(screen.getByRole('button',{name:/إنشاء المدير والدخول/}))
    expect(await screen.findByRole('alert')).toHaveTextContent('كلمتا المرور غير متطابقتين')
  })
  it('retries the setup check without reloading when the local API is temporarily unavailable',async()=>{
    const fetchMock=vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(new Response(JSON.stringify({needsSetup:false}),{status:200}))
    vi.stubGlobal('fetch',fetchMock)
    render(<LoginScreen/>)
    expect(await screen.findByRole('alert')).toHaveTextContent('تعذر الاتصال بخادم مدار المحلي')
    fireEvent.click(screen.getByRole('button',{name:'إعادة المحاولة'}))
    expect(await screen.findByText('تسجيل الدخول')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
  it('shows the API error when credentials are rejected',async()=>{
    vi.stubGlobal('fetch',vi.fn().mockImplementation(async(url:string)=>{
      if(String(url).includes('setup-status'))return new Response(JSON.stringify({needsSetup:false}),{status:200})
      return new Response(JSON.stringify({error:'بيانات الدخول غير صحيحة.'}),{status:401})
    }))
    render(<LoginScreen/>)
    expect(await screen.findByText('تسجيل الدخول')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('البريد الإلكتروني'),{target:{value:'wrong@madar.edu'}})
    fireEvent.change(screen.getByLabelText('كلمة المرور'),{target:{value:'wrong-password'}})
    fireEvent.click(screen.getByRole('button',{name:/الدخول إلى النظام/}))
    expect(await screen.findByRole('alert')).toHaveTextContent('بيانات الدخول غير صحيحة.')
    expect(useAuthStore.getState().user).toBeNull()
  })
  it('allows the user to reveal and hide the password',async()=>{
    mockFetch(false);render(<LoginScreen/>)
    expect(await screen.findByText('تسجيل الدخول')).toBeInTheDocument()
    const password=screen.getByLabelText('كلمة المرور')
    expect(password).toHaveAttribute('type','password')
    fireEvent.click(screen.getByRole('button',{name:'إظهار كلمة المرور'}))
    expect(password).toHaveAttribute('type','text')
    fireEvent.click(screen.getByRole('button',{name:'إخفاء كلمة المرور'}))
    expect(password).toHaveAttribute('type','password')
  })
  it('logs in with real credentials and no role picker',async()=>{
    mockFetch(false);render(<LoginScreen/>)
    expect(await screen.findByText('تسجيل الدخول')).toBeInTheDocument()
    expect(screen.queryByText('نوع الحساب')).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('البريد الإلكتروني'),{target:{value:'admin@school.edu'}})
    fireEvent.change(screen.getByLabelText('كلمة المرور'),{target:{value:'a-strong-password'}})
    fireEvent.click(screen.getByRole('button',{name:/الدخول إلى النظام/}))
    await waitFor(()=>expect(useAuthStore.getState().user?.role).toBe('school_admin'))
  })
})
