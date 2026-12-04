<script setup>
import { computed } from 'vue'
import { useSesionStore } from '@/stores/sesion'

const sesion = useSesionStore()

// 1234 → «1.234» (separador de miles en català)
const saldoFormateado = computed(() => sesion.saldo.toLocaleString('ca'))
</script>

<template>
  <div class="fitxes" :title="`${saldoFormateado} fitxes`">
    <span class="fitxes__icona" aria-hidden="true">🪙</span>
    <span class="fitxes__valor">{{ saldoFormateado }}</span>
    <span class="fitxes__text">fitxes</span>
  </div>
</template>

<style scoped>
.fitxes {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  background: var(--color-surface-raised);
  border: 2px solid var(--color-gold);
  border-radius: var(--radius-md);
}

.fitxes__icona {
  font-size: 1.25rem;
}

.fitxes__valor {
  color: var(--color-gold);
  font-family: var(--font-pixel);
  font-size: var(--font-size-md);
}

.fitxes__text {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}
</style>
