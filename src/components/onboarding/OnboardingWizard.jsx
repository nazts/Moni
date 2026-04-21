import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { markNotificationPermissionPrompted, requestNotificationPermissionIfNeeded } from '../../lib/systemNotifications'
import { ArrowRight, ArrowLeft, CheckCircle2, DollarSign, Calendar, GraduationCap, Target, Plane, Home, Rocket, ChevronRight, PieChart } from 'lucide-react'
import Button from '../ui/Button'
import Input from '../ui/Input'

const DEFAULT_CURRENCY = 'DOP'
const SUPPORTED_CURRENCIES = ['DOP', 'USD', 'EUR', 'MXN', 'COP', 'GBP']
const COUNTRY_TO_CURRENCY = {
  'República Dominicana': 'DOP',
  'México': 'MXN',
  'Colombia': 'COP',
  'España': 'EUR',
  'Estados Unidos': 'USD',
}

const COUNTRIES = [
  'República Dominicana', 'México', 'Colombia', 'España', 'Argentina', 
  'Chile', 'Perú', 'Estados Unidos', 'Venezuela', 'Ecuador', 'Otro'
]

// Common wrapper for wizard steps moved outside to prevent unmounting/focus loss!
const StepWrapper = ({ title, desc, children }) => (
  <motion.div 
    initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
    className="flex flex-col h-full"
  >
    <div className="mb-6 flex-shrink-0">
      <h2 className="text-2xl font-bold text-white mb-2">{title}</h2>
      <p className="text-sm text-[rgba(255,255,255,0.6)] leading-relaxed">{desc}</p>
    </div>
    <div className="flex-1 space-y-5 overflow-y-auto pb-4 scrollbar-thin">
      {children}
    </div>
  </motion.div>
)

export default function OnboardingWizard() {
  const { user, profile, fetchProfile } = useAuth()
  const [step, setStep] = useState(1)
  const [submitting, setSubmitting] = useState(false)
  
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    country: 'República Dominicana',
    
    incomeType: 'variable', // 'fixed' | 'variable'
    incomeAmount: '',
    paymentFrequency: 'quincenal', // 'semanal', 'quincenal', 'mensual'
    payDays: '15 y 30',
    
    fixedExpensesList: [{ name: 'Luz', amount: '' }, { name: 'Agua', amount: '' }],
    isStudent: false,
    studentExpenses: '',
    
    goalName: '',
    goalAmount: '',

    ruleNeeds: 50,
    ruleWants: 30,
    ruleSavings: 20,

    appLanguage: localStorage.getItem('moni_lang') || 'es',
    appCurrency: localStorage.getItem('app_curr') || DEFAULT_CURRENCY,
    appTheme: localStorage.getItem('theme') || 'dark',
    pushNotifications: true,
    offlineAutoSync: true,
  })

  useEffect(() => {
    const suggestedCurrency = COUNTRY_TO_CURRENCY[form.country] || DEFAULT_CURRENCY
    if (suggestedCurrency !== form.appCurrency && (!form.appCurrency || form.appCurrency === DEFAULT_CURRENCY)) {
      setForm((prev) => ({ ...prev, appCurrency: suggestedCurrency }))
    }
  }, [form.country, form.appCurrency])

  // Recalculate auto-budget if needed when passing to step 5
  useEffect(() => {
    if (step === 5 && form.incomeType === 'fixed') {
      const income = Number(form.incomeAmount) || 0
      if (income <= 0) return

      const totalFixed = form.fixedExpensesList.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0)
      const studentExp = form.isStudent ? (Number(form.studentExpenses) || 0) : 0
      const totalNeedsAmount = totalFixed + studentExp

      const actualNeedsPct = Math.round((totalNeedsAmount / income) * 100)
      
      let baseNeeds = 50
      let baseWants = 30
      let baseSavings = 20

      if (actualNeedsPct > 50) {
        // Necesidades superan el 50%, debemos ajustar
        baseNeeds = Math.min(actualNeedsPct, 90) // Cap at 90% purely so we have something left
        const left = 100 - baseNeeds
        baseWants = Math.floor(left * 0.6)
        baseSavings = left - baseWants
      } else if (actualNeedsPct < 50) {
        // Sobra dinero de las necesidades! Lo mandamos al ahorro por el "momentum" de la meta
        baseNeeds = actualNeedsPct > 10 ? actualNeedsPct : 30 // Al menos asignamos 30% para margen de error si es muy bajo
        const left = 100 - baseNeeds
        // Como tenemos una meta, asignamos más al ahorro que a los deseos
        baseSavings = Math.floor(left * 0.6)
        baseWants = left - baseSavings
      }

      setForm(f => ({ ...f, ruleNeeds: baseNeeds, ruleWants: baseWants, ruleSavings: baseSavings }))
    }
  }, [step, form.incomeType, form.incomeAmount, form.fixedExpensesList, form.isStudent, form.studentExpenses])

  // Only show if logged in but onboarding is NOT completed
  if (!user || !profile || profile.onboarding_completed) return null;

  const handleNext = () => setStep(s => s + 1)
  const handlePrev = () => setStep(s => s - 1)

  const handleSubmit = async () => {
    setSubmitting(true)
    try {
      // Calcular el total de los gastos fijos de la lista
      const totalFixedExpenses = form.fixedExpensesList.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0)

      // 1. Update Profile Information
      const financial_profile = {
        income_type: form.incomeType,
        income_amount: Number(form.incomeAmount),
        payment_frequency: form.paymentFrequency,
        pay_days: form.payDays,
        fixed_expenses: totalFixedExpenses,
        fixed_expenses_list: form.fixedExpensesList.filter(e => e.name.trim() !== '' && Number(e.amount) > 0),
        is_student: form.isStudent,
        student_expenses: Number(form.studentExpenses || 0),
        app_preferences: {
          language: form.appLanguage,
          currency: form.appCurrency || DEFAULT_CURRENCY,
          theme: form.appTheme,
          push_notifications: form.pushNotifications,
          offline_auto_sync: form.offlineAutoSync,
        },
      }

      await supabase.from('profiles').update({
        first_name: form.firstName,
        last_name: form.lastName,
        onboarding_completed: true,
        financial_profile
      }).eq('id', user.id)

      // 2. Create the first financial goal if provided
      if (form.goalName && Number(form.goalAmount) > 0) {
        await supabase.from('savings_goals').insert({
          user_id: user.id,
          name: form.goalName,
          target_amount: Number(form.goalAmount),
          current_amount: 0,
          description: 'Meta creada en bienvenida'
        })
      }

      // 3. Save savings rule
      // Check if savings_rule exists, otherwise insert
      const { data: extRule } = await supabase.from('savings_rule').select('id').eq('user_id', user.id).maybeSingle()
      const rulePayload = {
        necessities_pct: form.ruleNeeds,
        wants_pct: form.ruleWants,
        savings_pct: form.ruleSavings
      }
      if (extRule) {
        await supabase.from('savings_rule').update({ ...rulePayload, updated_at: new Date().toISOString() }).eq('user_id', user.id)
      } else {
        await supabase.from('savings_rule').insert({ user_id: user.id, ...rulePayload })
      }

      // 4. Apply app preferences immediately in local runtime.
      localStorage.setItem('moni_lang', form.appLanguage)
      localStorage.setItem('app_curr', form.appCurrency || DEFAULT_CURRENCY)
      localStorage.setItem('theme', form.appTheme)
      window.dispatchEvent(new CustomEvent('moni-theme-sync', { detail: { theme: form.appTheme } }))

      if (form.pushNotifications) {
        await requestNotificationPermissionIfNeeded()
        markNotificationPermissionPrompted(user.id)
      }

      // Refresh the profile to unmount this wizard
      await fetchProfile(user.id)
    } catch (e) {
      console.error("Error saving onboarding:", e)
    } finally {
      setSubmitting(false)
    }
  }

  const addExpenseRow = () => {
    setForm({ ...form, fixedExpensesList: [...form.fixedExpensesList, { name: '', amount: '' }] })
  }

  const updateExpenseRow = (index, field, value) => {
    const list = [...form.fixedExpensesList]
    list[index][field] = value
    setForm({ ...form, fixedExpensesList: list })
  }

  const removeExpenseRow = (index) => {
    const list = [...form.fixedExpensesList]
    list.splice(index, 1)
    setForm({ ...form, fixedExpensesList: list })
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--bg)]/95 backdrop-blur-md p-4">
      <div className="w-full max-w-md bg-[#161922] border border-[rgba(255,255,255,0.1)] rounded-[24px] shadow-2xl flex flex-col overflow-hidden h-[620px] max-h-[95vh]">
        
        {/* Progress Bar */}
        <div className="h-1.5 w-full bg-[rgba(255,255,255,0.05)]">
          <div className="h-full bg-blue-500 transition-all duration-500" style={{ width: `${(step / 6) * 100}%` }} />
        </div>

        <div className="flex-1 p-6 flex flex-col relative overflow-hidden">
          
          <AnimatePresence mode="wait">
            {step === 1 && (
              <StepWrapper key="step1" title="Bienvenido a Moni 👋" desc="Vamos a personalizar tu experiencia. ¿Cómo te llamamos?">
                <Input label="Nombre / Apodo *" placeholder="Ej. Carlos" value={form.firstName} onChange={e => setForm({...form, firstName: e.target.value})} />
                <Input label="Apellido (Opcional)" placeholder="Ej. Pérez" value={form.lastName} onChange={e => setForm({...form, lastName: e.target.value})} />
                <div>
                  <label className="text-sm text-[var(--text-secondary)] mb-1.5 block">¿De qué país eres?</label>
                  <select 
                    className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.12)] rounded-[10px] px-3 py-3 text-white text-[14px] outline-none"
                    value={form.country} onChange={e => setForm({...form, country: e.target.value})}
                  >
                    {COUNTRIES.map(c => <option key={c} value={c} className="bg-[#161922]">{c}</option>)}
                  </select>
                </div>
              </StepWrapper>
            )}

            {step === 2 && (
              <StepWrapper key="step2" title="Tus Ingresos 💰" desc="Para ayudarte a presupuestar, ¿cómo es tu situación de ingresos?">
                <div className="grid grid-cols-1 gap-3 mb-2">
                  <button onClick={() => setForm({...form, incomeType: 'variable'})} className={`p-4 rounded-[14px] border transition-all text-left ${form.incomeType === 'variable' ? 'border-orange-500 bg-orange-500/10' : 'border-[rgba(255,255,255,0.1)] hover:bg-[rgba(255,255,255,0.05)]'}`}>
                    <div className={`mb-2 ${form.incomeType === 'variable' ? 'text-orange-500' : 'text-gray-400'}`}><DollarSign size={20}/></div>
                    <div className={`text-sm font-semibold ${form.incomeType === 'variable' ? 'text-orange-400' : 'text-gray-300'}`}>Ingresos Variables</div>
                  </button>
                </div>

                <p className="text-sm text-gray-400 bg-gray-800/50 p-4 rounded-lg">Como tienes ingresos variables, registraremos tus ganancias a medida que las vayas obteniendo en el mes.</p>
              </StepWrapper>
            )}

            {step === 3 && (
              <StepWrapper key="step3" title="Tus Gastos Fijos 📉" desc="Lista los gastos obligatorios que sabes que vas a pagar (Alquiler, Luz, Agua).">
                
                <div className="space-y-3">
                  {form.fixedExpensesList.map((expense, i) => (
                    <div key={i} className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <div className="flex-1">
                        <input 
                          type="text" 
                          placeholder="Título del gasto" 
                          value={expense.name} 
                          onChange={(e) => updateExpenseRow(i, 'name', e.target.value)}
                          className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.12)] rounded-[10px] sm:rounded-r-none px-3 py-2 text-white outline-none text-sm placeholder:text-[rgba(255,255,255,0.3)]"
                        />
                      </div>
                      <div className="w-full sm:w-[120px]">
                        <input 
                          type="number" 
                          placeholder="Monto" 
                          value={expense.amount} 
                          onChange={(e) => updateExpenseRow(i, 'amount', e.target.value)}
                          className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.12)] rounded-[10px] sm:rounded-l-none px-3 py-2 text-white outline-none text-sm placeholder:text-[rgba(255,255,255,0.3)]"
                        />
                      </div>
                      {form.fixedExpensesList.length > 1 && (
                        <button 
                          onClick={() => removeExpenseRow(i)} 
                          className="w-8 h-8 self-end sm:self-auto flex items-center justify-center text-red-400 hover:bg-red-400/10 rounded-full transition-colors flex-shrink-0 ml-1"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                  <button 
                    onClick={addExpenseRow}
                    className="text-13px text-blue-400 hover:text-blue-300 font-medium py-1 mt-1 transition-colors flex flex-shrink-0"
                  >
                    + Agregar otro gasto
                  </button>
                </div>

                <div className="pt-2 border-t border-[rgba(255,255,255,0.1)] mt-2">
                  <label className="text-sm text-[var(--text-secondary)] mb-3 block pt-2">¿Actualmente estudias / pagas colegio?</label>
                  <div className="flex gap-4 mb-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="radio" checked={form.isStudent} onChange={() => setForm({...form, isStudent: true})} className="accent-blue-500" />
                      <span className="text-sm text-white">Sí, estudio</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="radio" checked={!form.isStudent} onChange={() => setForm({...form, isStudent: false})} className="accent-blue-500" />
                      <span className="text-sm text-white">No</span>
                    </label>
                  </div>
                </div>

                {form.isStudent && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <Input label="¿Cuánto pagas de mensualidad estudiantil?" type="number" placeholder="0.00" value={form.studentExpenses} onChange={e => setForm({...form, studentExpenses: e.target.value})} />
                  </motion.div>
                )}
              </StepWrapper>
            )}

            {step === 4 && (
              <StepWrapper key="step4" title="Tu Meta Principal 🎯" desc="¿Qué gran logro financiero de ahorro quieres conseguir próximamente?">
                <div className="space-y-4">
                  <Input label="Nombre de tu Meta" placeholder="Ej. Viaje a Cancún, Casa propia..." value={form.goalName} onChange={e => setForm({...form, goalName: e.target.value})} />
                  <Input label="¿Cuánto necesitas reunir? (Monto Objetivo)" type="number" placeholder="25000" value={form.goalAmount} onChange={e => setForm({...form, goalAmount: e.target.value})} />
                </div>
                
                <div className="mt-8 flex justify-center">
                  <div className="w-20 h-20 bg-blue-500/20 rounded-full flex items-center justify-center border border-blue-500/30">
                    <Rocket className="text-blue-400" size={32} />
                  </div>
                </div>
              </StepWrapper>
            )}

            {step === 5 && (
              <StepWrapper key="step5" title="Tu Regla Divina 📊" desc="Usaremos la regla 50/30/20. Hemos ajustado los porcentajes con base a tus gastos y los hemos balanceado hacia tus metas. Siéntete libre de adaptarlos.">
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2">
                  <div className="bg-red-500/10 border border-red-500/30 p-3 rounded-xl text-center">
                    <div className="text-[10px] text-red-300 font-medium uppercase">Necesidades</div>
                    <div className="text-2xl font-bold text-red-500">{form.ruleNeeds}%</div>
                  </div>
                  <div className="bg-yellow-500/10 border border-yellow-500/30 p-3 rounded-xl text-center">
                    <div className="text-[10px] text-yellow-300 font-medium uppercase">Deseos</div>
                    <div className="text-2xl font-bold text-yellow-500">{form.ruleWants}%</div>
                  </div>
                  <div className="bg-green-500/10 border border-green-500/30 p-3 rounded-xl text-center">
                    <div className="text-[10px] text-green-300 font-medium uppercase">Ahorro</div>
                    <div className="text-2xl font-bold text-green-500">{form.ruleSavings}%</div>
                  </div>
                </div>

                {form.ruleNeeds + form.ruleWants + form.ruleSavings !== 100 && (
                  <div className="text-[13px] bg-red-500/20 text-red-400 font-semibold text-center p-2 rounded-lg">
                    Tus porcentajes actuales suman {form.ruleNeeds + form.ruleWants + form.ruleSavings}%. Deben sumar exactamente 100%.
                  </div>
                )}

                <div className="space-y-5 pt-3">
                  <div>
                    <div className="flex justify-between text-sm text-[var(--text-secondary)] mb-1.5 font-medium">
                      <span>Necesidades <span className="text-[11px] text-gray-500 font-normal">(50% sugerido)</span></span>
                    </div>
                    <input type="range" className="w-full accent-red-500 h-2 bg-[rgba(255,255,255,0.1)] rounded-full appearance-none outline-none" min="0" max="100" value={form.ruleNeeds} onChange={(e) => setForm({...form, ruleNeeds: Number(e.target.value)})} />
                  </div>
                  <div>
                    <div className="flex justify-between text-sm text-[var(--text-secondary)] mb-1.5 font-medium">
                      <span>Deseos <span className="text-[11px] text-gray-500 font-normal">(30% sugerido)</span></span>
                    </div>
                    <input type="range" className="w-full accent-yellow-500 h-2 bg-[rgba(255,255,255,0.1)] rounded-full appearance-none outline-none" min="0" max="100" value={form.ruleWants} onChange={(e) => setForm({...form, ruleWants: Number(e.target.value)})} />
                  </div>
                  <div>
                    <div className="flex justify-between text-sm text-[var(--text-secondary)] mb-1.5 font-medium">
                      <span>Ahorros & Inversión <span className="text-[11px] text-gray-500 font-normal">(20% sugerido)</span></span>
                    </div>
                    <input type="range" className="w-full accent-green-500 h-2 bg-[rgba(255,255,255,0.1)] rounded-full appearance-none outline-none" min="0" max="100" value={form.ruleSavings} onChange={(e) => setForm({...form, ruleSavings: Number(e.target.value)})} />
                  </div>
                </div>

                <div className="text-[11px] text-[rgba(255,255,255,0.5)] leading-relaxed mt-2 text-center pb-2">
                  Puedes distribuir los sobrantes de tus gastos obligatorios hacia la meta configurada previamente usando estos controles.
                </div>
              </StepWrapper>
            )}

            {step === 6 && (
              <StepWrapper key="step6" title="Configura tu App ⚙️" desc="Define tus preferencias iniciales para usar Moni desde el primer momento en todos tus dispositivos.">
                <div>
                  <label className="text-sm text-[var(--text-secondary)] mb-1.5 block">Idioma de la app</label>
                  <select
                    className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.12)] rounded-[10px] px-3 py-3 text-white text-[14px] outline-none"
                    value={form.appLanguage}
                    onChange={(e) => setForm({ ...form, appLanguage: e.target.value })}
                  >
                    <option value="es" className="bg-[#161922]">Español</option>
                    <option value="en" className="bg-[#161922]">English</option>
                  </select>
                </div>

                <div>
                  <label className="text-sm text-[var(--text-secondary)] mb-1.5 block">Moneda principal</label>
                  <select
                    className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.12)] rounded-[10px] px-3 py-3 text-white text-[14px] outline-none"
                    value={form.appCurrency}
                    onChange={(e) => setForm({ ...form, appCurrency: e.target.value })}
                  >
                    {SUPPORTED_CURRENCIES.map((code) => (
                      <option key={code} value={code} className="bg-[#161922]">{code}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-sm text-[var(--text-secondary)] mb-1.5 block">Tema visual</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      onClick={() => setForm({ ...form, appTheme: 'light' })}
                      className={`p-3 rounded-[12px] border text-sm font-medium transition-colors ${form.appTheme === 'light' ? 'border-blue-500 bg-blue-500/10 text-blue-300' : 'border-[rgba(255,255,255,0.12)] text-white'}`}
                    >
                      Claro
                    </button>
                    <button
                      onClick={() => setForm({ ...form, appTheme: 'dark' })}
                      className={`p-3 rounded-[12px] border text-sm font-medium transition-colors ${form.appTheme === 'dark' ? 'border-blue-500 bg-blue-500/10 text-blue-300' : 'border-[rgba(255,255,255,0.12)] text-white'}`}
                    >
                      Oscuro
                    </button>
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <label className="flex items-center justify-between gap-3 p-3 rounded-[12px] border border-[rgba(255,255,255,0.12)] bg-[rgba(255,255,255,0.03)]">
                    <span className="text-sm text-white">Activar notificaciones de pagos</span>
                    <input
                      type="checkbox"
                      checked={form.pushNotifications}
                      onChange={(e) => setForm({ ...form, pushNotifications: e.target.checked })}
                      className="accent-blue-500"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 p-3 rounded-[12px] border border-[rgba(255,255,255,0.12)] bg-[rgba(255,255,255,0.03)]">
                    <span className="text-sm text-white">Sincronizar automaticamente al reconectar</span>
                    <input
                      type="checkbox"
                      checked={form.offlineAutoSync}
                      onChange={(e) => setForm({ ...form, offlineAutoSync: e.target.checked })}
                      className="accent-blue-500"
                    />
                  </label>
                </div>
              </StepWrapper>
            )}
          </AnimatePresence>

          {/* Nav Buttons */}
          <div className="mt-auto pt-4 flex gap-3 border-t border-[rgba(255,255,255,0.05)] pt-4">
            {step > 1 && (
              <button 
                onClick={handlePrev}
                disabled={submitting}
                className="w-12 h-12 flex-shrink-0 flex items-center justify-center rounded-[12px] bg-[rgba(255,255,255,0.05)] hover:bg-[rgba(255,255,255,0.1)] transition-colors border border-[rgba(255,255,255,0.1)] text-white disabled:opacity-50"
              >
                <ArrowLeft size={18} />
              </button>
            )}
            
            {step < 6 ? (
              <button 
                onClick={handleNext}
                disabled={step === 1 && !form.firstName.trim()}
                className="flex-1 h-12 flex items-center justify-center gap-2 rounded-[12px] bg-blue-600 hover:bg-blue-500 transition-colors text-white font-semibold shadow-lg disabled:opacity-50 disabled:bg-gray-700"
              >
                Siguiente <ArrowRight size={18} />
              </button>
            ) : (
              <button 
                onClick={handleSubmit}
                disabled={submitting || (form.ruleNeeds + form.ruleWants + form.ruleSavings !== 100)}
                className="flex-1 h-12 flex items-center justify-center gap-2 rounded-[12px] bg-green-600 hover:bg-green-500 transition-colors text-white font-semibold shadow-lg disabled:opacity-50 disabled:bg-gray-700"
              >
                {submitting ? 'Terminando...' : 'Comenzar mi Plan'} <CheckCircle2 size={18} />
              </button>
            )}
          </div>

        </div>
      </div>
    </div>
  )
}
