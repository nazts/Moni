# Changelog

## v0.3 - 2026-04-14

Este documento resume los cambios funcionales, visuales y técnicos aplicados durante la iteración actual del proyecto.

### 1) UI móvil y navegación
- Se redimensionaron y refinaron las acciones rápidas del dashboard para móvil.
- Se ajustó la barra inferior móvil para mejorar áreas táctiles, espaciado y adaptación en pantallas pequeñas.
- Se corrigió el desborde visual de iconos durante animaciones de navegación.
- Se redujo la intensidad de animación para una transición más sobria.
- Se actualizaron cabecera y distribución del sidebar móvil, con cierre más claro.
- Se eliminó la etiqueta de plan gratuito del perfil lateral.
- Se actualizó versión visible en la app a v0.3.

Archivos clave:
- src/components/layout/MobileNav.jsx
- src/components/layout/Sidebar.jsx
- src/pages/Dashboard.jsx

### 2) Ventanas flotantes del menú lateral
- Se corrigió el selector de moneda para que abra como overlay real flotante sobre toda la pantalla usando portal, evitando recortes por el contenedor del menú.
- Se reemplazó el selector nativo de idioma por un selector custom con estilo unificado y comportamiento flotante.

Archivos clave:
- src/components/ui/CurrencyPicker.jsx
- src/components/ui/LanguagePicker.jsx
- src/components/layout/Sidebar.jsx

### 3) Dashboard: flujo ingreso y metas
- Se corrigió la lógica de ingresos vinculados a metas:
  - Si se vincula un ingreso a una meta, se registra como aporte a meta.
  - Evita duplicar ese monto como ingreso normal.
- Se añadió etiqueta y parsing de aportes a meta para mostrar mejor contexto.
- Se mejoró persistencia de caché local del dashboard para transacciones, metas, deudas y regla.

Archivos clave:
- src/pages/Dashboard.jsx

### 4) Transacciones: visibilidad y consistencia
- Se agregó parsing robusto de aportes a meta con marcador técnico.
- Se incorporó etiqueta visual para aportes a meta.
- Se mejoró actualización de caché local al eliminar transacciones online.

Archivos clave:
- src/pages/Transactions.jsx

### 5) Settings: estabilidad y rediseño funcional
- Se corrigieron errores de runtime en settings:
  - import faltante de spinner.
  - icono inválido en sección de reportes.
- Se unificaron datos personales y seguridad en una misma ventana.
- Se incorporó recuperación de contraseña mediante Supabase (envío por correo).
- Se dejó bloque 50/30/20 en estado próximamente, visualmente difuminado y no interactivo.

Archivos clave:
- src/pages/Settings.jsx
- src/components/ui/Modal.jsx
- src/components/ui/ConfirmModal.jsx

### 6) Metas de ahorro
- Se corrigió el botón de eliminación que llamaba un handler incorrecto.
- Se añadió historial persistente local de metas cumplidas.
- Se registra automáticamente una meta en historial al completarse.

Archivos clave:
- src/pages/SavingsGoals.jsx

### 7) Alertas y experiencia general
- Se añadió autocierre global de alertas por defecto a 7 segundos.

Archivos clave:
- src/components/ui/Alert.jsx

### 8) Layout, scroll y control de desbordes
- Se corrigió scroll móvil en layouts flex con ajustes de min-height.
- Se adaptó alto base a 100dvh para mejor comportamiento en móviles modernos.
- Se reforzó wrapping global de texto para evitar desbordes en vistas pequeñas.
- Se añadieron truncados y ajustes en sidebar, nav móvil y modales para textos largos.

Archivos clave:
- src/components/layout/Layout.jsx
- src/index.css
- src/components/layout/Sidebar.jsx
- src/components/layout/MobileNav.jsx
- src/components/ui/Modal.jsx

### 9) Tema y animación
- Se implementó animación tipo lluvia para transición de tema con capa visual temporal.
- Se añadieron estilos y keyframes de soporte para la transición.

Archivos clave:
- src/context/ThemeContext.jsx
- src/index.css

### 10) Internacionalización
- Se agregaron claves faltantes en inglés y español para settings, recuperación de contraseña, metas cumplidas y aportes a meta.

Archivos clave:
- src/i18n.js

### 11) Rendimiento
- Se aplicó lazy loading en rutas principales con Suspense para reducir costo de carga inicial.

Archivos clave:
- src/App.jsx

### 12) Android y pantalla completa
- Se ajustó Android para edge-to-edge e inmersivo en actividad principal.
- Se configuraron barras de sistema transparentes y soporte de cutout.
- Se activó overlay de status bar en configuración de Capacitor.
- Se añadió viewport-fit=cover en HTML.

Archivos clave:
- android/app/src/main/java/com/example/moni/MainActivity.java
- android/app/src/main/res/values/styles.xml
- capacitor.config.ts
- index.html

### 13) CI/CD y entregables
- Se renombró el artefacto de GitHub Actions para APK:
  - Nombre de archivo final: Moni-Finanzas.apk
  - Nombre de artefacto: Moni-Finanzas-APK

Archivos clave:
- .github/workflows/build-apk.yml

### 14) Notas de compatibilidad
- Se mantuvo estrategia offline con cachés locales en dashboard, transacciones y metas.
- Cambios de UI orientados a mejorar legibilidad y usabilidad táctil en móvil.
- El módulo de regla 50/30/20 queda marcado como próximo, sin edición activa en esta versión.
