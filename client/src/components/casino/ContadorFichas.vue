<script setup>
import { computed } from 'vue'
import { useSesionStore } from '@/stores/sesion'

const sesion = useSesionStore()

// 1234 → «1.234» (separador de miles en català)
const saldoFormateado = computed(() => sesion.saldo.toLocaleString('ca'))
</script>

<template>
  <div class="fitxes" :title="`${saldoFormateado} fitxes`">
    <span class="fitxes__fitxa" aria-hidden="true"></span>
    <span class="fitxes__valor">{{ saldoFormateado }}</span>
    <span class="fitxes__text">fitxes</span>
  </div>
</template>

<style scoped>
.fitxes {
  display: inline-flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-2) var(--space-4) var(--space-2) var(--space-2);
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.55), rgba(0, 0, 0, 0.3));
  border: 1px solid var(--color-gold);
  border-radius: var(--radius-pill);
  box-shadow: var(--shadow-gold), inset 0 1px 0 rgba(255, 255, 255, 0.06);
}

/* Una fitxa de pòquer feta amb CSS: el cantell a ratlles blanques i granat, i el centre daurat */
.fitxes__fitxa {
  width: 30px;
  height: 30px;
  flex: none;
  border-radius: 50%;
  background:
    radial-gradient(circle, var(--color-gold-light) 0 33%, var(--color-gold-dark) 34% 39%, transparent 40%),
    repeating-conic-gradient(#f4efe2 0 15deg, var(--color-wine) 15deg 45deg);
  box-shadow:
    0 0 0 2px var(--color-wine-dark),
    0 2px 6px rgba(0, 0, 0, 0.6);
}

.fitxes__valor {
  color: var(--color-gold-light);
  font-family: var(--font-pixel);
  font-size: var(--font-size-md);
  text-shadow: 0 0 10px rgba(246, 220, 139, 0.4);
}

.fitxes__text {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}
</style>
