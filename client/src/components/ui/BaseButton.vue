<script setup>
defineProps({
  /** primary: acció principal (daurat) · secondary: acció normal · danger: sortir, esborrar... */
  variant: {
    type: String,
    default: 'primary',
    validator: (value) => ['primary', 'secondary', 'danger'].includes(value),
  },
  type: {
    type: String,
    default: 'button',
  },
  disabled: {
    type: Boolean,
    default: false,
  },
})
</script>

<template>
  <button :type="type" :disabled="disabled" class="base-button" :class="`base-button--${variant}`">
    <slot />
  </button>
</template>

<style scoped>
.base-button {
  position: relative;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-6);
  border: 1px solid transparent;
  border-radius: var(--radius-pill);
  font-family: var(--font-body);
  font-size: var(--font-size-md);
  font-weight: 700;
  letter-spacing: 0.02em;
  cursor: pointer;
  box-shadow:
    0 4px 0 rgba(0, 0, 0, 0.45),
    0 8px 18px rgba(0, 0, 0, 0.35);
  transition:
    transform var(--transition-fast),
    box-shadow var(--transition-fast),
    background var(--transition-fast),
    filter var(--transition-fast);
}

/* La llum que creua el botó en passar-hi el ratolí */
.base-button::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(110deg, transparent 30%, rgba(255, 255, 255, 0.45) 50%, transparent 70%);
  transform: translateX(-120%);
  transition: transform 0.6s ease;
  pointer-events: none;
}

.base-button:hover:not(:disabled)::after {
  transform: translateX(120%);
}

.base-button:hover:not(:disabled) {
  transform: translateY(-1px);
}

.base-button:active:not(:disabled) {
  transform: translateY(3px);
  box-shadow:
    0 1px 0 rgba(0, 0, 0, 0.45),
    0 3px 8px rgba(0, 0, 0, 0.3);
}

.base-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  filter: grayscale(0.4);
}

/* Principal: or metàl·lic */
.base-button--primary {
  background: var(--gradient-gold);
  border-color: var(--color-gold-dark);
  color: var(--color-text-on-gold);
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.35);
}

.base-button--primary:hover:not(:disabled) {
  background: var(--gradient-gold-hover);
  box-shadow:
    0 4px 0 rgba(0, 0, 0, 0.45),
    0 0 22px rgba(246, 220, 139, 0.45);
}

/* Secundari: només el contorn daurat */
.base-button--secondary {
  background: rgba(0, 0, 0, 0.25);
  border-color: var(--color-border-gold);
  color: var(--color-gold-light);
}

.base-button--secondary:hover:not(:disabled) {
  background: rgba(217, 178, 76, 0.12);
  border-color: var(--color-gold);
}

/* Perill (sortir, esborrar): granat */
.base-button--danger {
  background: var(--gradient-wine);
  border-color: #b8455a;
  color: var(--color-text);
}

.base-button--danger:hover:not(:disabled) {
  filter: brightness(1.15);
  box-shadow:
    0 4px 0 rgba(0, 0, 0, 0.45),
    0 0 18px rgba(220, 80, 100, 0.4);
}
</style>
