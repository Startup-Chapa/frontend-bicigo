<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useIamStore } from '../../../iam/application/iam.store.js'
const { t } = useI18n()
const iam = useIamStore()
const route = useRoute()
const modules = computed(() => [
  { name: 'trip-management-trips', title: 'trips', description: 'tripDescription', icon: 'pi pi-map' },
  { name: 'plans', title: 'billing', description: 'billingDescription', icon: 'pi pi-credit-card' },
  { name: 'fleet-bike-points', title: 'fleet', description: 'fleetDescription', icon: 'pi pi-map-marker' },
  { name: 'maintenance-report', title: 'report', description: 'reportDescription', icon: 'pi pi-wrench' },
  ...(iam.canManageMaintenance ? [{ name: 'maintenance-management', title: 'management', description: 'managementDescription', icon: 'pi pi-cog' }] : [])
])
</script>

<template>
  <section class="maintenance-page">
    <div class="page-heading"><p class="eyebrow">{{ t('common.brand') }}</p><h1>{{ t('integration.welcome', { name: iam.currentUser?.username }) }}</h1><p class="subtitle">{{ t('integration.subtitle') }}</p></div>
    <p v-if="route.query.denied" class="alert alert-danger" role="alert">{{ t('integration.noAccess') }}</p>
    <div class="current-plan surface"><span>{{ t('integration.plan') }}</span><strong>{{ t(iam.isPro ? 'integration.pro' : 'integration.tarifa') }}</strong><router-link :to="{ name: 'plans' }" class="text-link">{{ t('integration.billing') }} →</router-link></div>
    <div class="surface start-trip">
      <i class="pi pi-play-circle" aria-hidden="true" />
      <div class="start-trip-text">
        <h2>{{ t('trip.newTrip.title') }}</h2>
        <p class="muted">{{ t('trip.newTrip.subtitle') }}</p>
      </div>
      <router-link :to="{ name: 'trip-management-new' }" class="btn btn-primary">
        {{ t('trip.newTrip.start') }}
      </router-link>
    </div>
    <div class="module-grid"><article v-for="item in modules" :key="item.name" class="surface module-card"><i :class="item.icon" aria-hidden="true" /><h2>{{ t(`integration.${item.title}`) }}</h2><p class="muted">{{ t(`integration.${item.description}`) }}</p><router-link :to="{ name: item.name }" class="btn btn-primary">{{ t('integration.open') }}</router-link></article></div>
  </section>
</template>

<style scoped>
.start-trip {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 24px;
  margin-bottom: 28px;
}

.start-trip > i {
  flex-shrink: 0;
  font-size: 2rem;
  color: var(--color-primary-dark);
}

.start-trip-text {
  flex: 1;
  min-width: 0;
}

.start-trip-text h2 {
  margin: 0 0 4px;
  font-size: 1.1rem;
}

.start-trip-text p {
  margin: 0;
  font-size: .875rem;
}

.start-trip .btn {
  flex-shrink: 0;
}

@media (max-width: 600px) {
  .start-trip { flex-wrap: wrap; }
  .start-trip .btn { width: 100%; }
}
</style>
