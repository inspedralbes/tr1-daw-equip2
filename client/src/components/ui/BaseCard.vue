<script setup>
defineProps({
  title: {
    type: String,
    default: '',
  },
})
</script>

<template>
  <section class="base-card">
    <header v-if="title || $slots.header" class="base-card__header">
      <slot name="header">
        <h2 class="base-card__title">{{ title }}</h2>
      </slot>
    </header>
    <div class="base-card__body">
      <slot />
    </div>
    <footer v-if="$slots.footer" class="base-card__footer">
      <slot name="footer" />
    </footer>
  </section>
</template>

<style scoped>
/* Doble marc daurat (la vora i una línia de dins) i els pals de la baralla a les cantonades */
.base-card {
  position: relative;
  background: var(--gradient-surface);
  border: 1px solid var(--color-gold-dark);
  border-radius: var(--radius-lg);
  box-shadow:
    inset 0 0 0 5px rgba(5, 17, 11, 0.9),
    inset 0 0 0 6px var(--color-border-gold),
    var(--shadow-card);
  padding: var(--space-8);
}

.base-card::before,
.base-card::after {
  position: absolute;
  top: 12px;
  font-size: 0.85rem;
  color: var(--color-gold);
  opacity: 0.55;
  pointer-events: none;
}

.base-card::before {
  content: '♠';
  left: 16px;
}

.base-card::after {
  content: '♦';
  right: 16px;
  color: #e07a7a;
}

/* El títol en or, amb una línia daurada a sota que s'esvaeix cap a la dreta */
.base-card__title {
  position: relative;
  font-size: var(--font-size-lg);
  margin-bottom: var(--space-6);
  padding-bottom: var(--space-3);
  color: var(--color-gold-light);
  text-shadow: 0 2px 0 rgba(0, 0, 0, 0.5);
}

.base-card__title::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  background: linear-gradient(90deg, var(--color-gold) 0%, var(--color-gold-dark) 45%, transparent 100%);
}

.base-card__footer {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  justify-content: flex-end;
  margin-top: var(--space-6);
}
</style>
