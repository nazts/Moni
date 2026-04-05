-- =========================================================
-- FIX PARA ALTA PRECISIÓN MATEMÁTICA EN MULTIMONEDA (MONI)
-- =========================================================
-- Cambiamos las columnas de valor monetario de 2 decimales 
-- a 6 decimales para evitar la pérdida de centavos (.07)
-- al convertir a la moneda base (USD) para almacenamiento.

ALTER TABLE transactions ALTER COLUMN amount TYPE DECIMAL(16,6);
ALTER TABLE savings_goals ALTER COLUMN target_amount TYPE DECIMAL(16,6);
ALTER TABLE savings_goals ALTER COLUMN current_amount TYPE DECIMAL(16,6);
ALTER TABLE debts ALTER COLUMN amount TYPE DECIMAL(16,6);
