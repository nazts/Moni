# Moni - Registro de Errores y Soluciones Conocidas

Este archivo sirve como bitácora de errores comunes o ya solucionados en el proyecto para evitar repetirlos en futuras modificaciones.

## 1. Error de variables de entorno de Supabase (Vite)
- **Problema:** Se intentó usar las variables `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`, lo que causaba un error en el registro porque el entorno no podía leerlas.
- **Solución y Regla Futura:** Este proyecto usa **Vite**, no Next.js. Todas las variables de entorno de frontend deben estar prefijadas estrictamente con `VITE_` (ejemplo: `VITE_SUPABASE_URL`).
- **Estado:** ✅ Solucionado.

## 2. Pantalla Negra tras iniciar sesión (Uncaught React Exceptions)
- **Problema:** Al iniciar sesión, un usuario que tenía una transacción con categoría nula o indefinida causaba que `tx.category.toLowerCase()` tirara un error de JavaScript (`Cannot read properties of null`). Al no haber un límite de error (ErrorBoundary), toda la aplicación colapsaba dejando la pantalla en blanco o negro.
- **Solución y Regla Futura:** 
  - Se agregó validación (`tx.category || 'other'`) para no estallar en atributos indefinidos.
  - Se creó un `ErrorBoundary` global en `App.jsx`. Para cualquier error futuro asíncrono o de dibujado, la pantalla mostrará el "Stack trace" en lugar de morir silenciosamente.
  - *Regla futura*: Jamás hacer `.toLowerCase()`, `.map()` o acceder a propiedades de objetos profundamente sin usar "optional chaining" (`?.`) o encubrirlo en verificaciones de `null`.
- **Estado:** ✅ Solucionado.

## 3. Pérdida de foco en inputs en OnboardingWizard (React Re-renders)
- **Problema:** Al escribir en los inputs de los componentes hijos del Wizard, el teclado/foco se perdía en cada cambio de tecla (`onChange`).
- **Solución y Regla Futura:** Estábamos declarando componentes anidados (como `StepWrapper`) **dentro** del bloque principal de render del Wizard. Esto causaba que con cada pulsación de tecla, React destruyera y recreara la instancia del wrapper entero. Se movió la definición al scope superior (fuera del componente).
- **Estado:** ✅ Solucionado.

## 4. Textos invisibles en Modo Claro (Hardcoded Colors en Tailwind)
- **Problema:** Al aplicar correctamente un diseño monocromático con fondos blancos/claros, algunos textos y componentes en el `Dashboard.jsx` se volvieron invisibles. Esto ocurrió porque los colores estaban codificados estáticamente a "blanco con transparencia" (`rgba(255,255,255,x)`), los cuales funcionan únicamente en modos oscuros.
- **Solución y Regla Futura:** Se reemplazaron todos los `.text-[rgba(...)]` y colores fijos con las variables dinámicas de diseño de la aplicación (`var(--text-primary)`, `var(--text-secondary)`, `var(--surface2)`, `var(--border)`).
  - *Regla futura*: NUNCA usar colores fijos con utilidades puras de Tailwind como `text-white` o `text-[rgba(255,255,255,0.8)]` para textos o fondos base si la aplicación soporta una paleta flexible o de modos (Claro/Oscuro). Únicamente se permiten en contextos fijos y estrictos obligados a mantenerse de un color (ej, botones, barras principales o modales predeterminadas a modo oscuro de por vida sin mutación).
- **Estado:** ✅ Solucionado.
