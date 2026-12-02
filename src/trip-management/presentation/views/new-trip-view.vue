<script setup>

import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useToast } from 'primevue/usetoast'
import { useFleetStore } from '../../../fleet-station-managment/application/fleet.store.js'
import { useIamStore } from '../../../iam/application/iam.store.js'
import { useBillingStore } from '../../../billing/application/billing-store.js'
import useTripManagementStore from '../../application/trip-management.store.js'
import { Trip } from '../../domain/model/trip.entity.js'
import { BicycleStatus } from '../../../fleet-station-managment/domain/model/bicycle-status.enum.js'
import { BikePointStatus } from '../../../fleet-station-managment/domain/model/bike-point-status.enum.js'

const { t } = useI18n()
const router = useRouter()
const toast = useToast()
const fleetStore = useFleetStore()
const tripStore = useTripManagementStore()
const iamStore = useIamStore()
const billingStore = useBillingStore()

const step = ref(1)
const selectedBikePoint = ref(null)
const selectedBicycle = ref(null)
const starting = ref(false)

onMounted(async () => {
  // pricePerKm sale del plan PAY_PER_USE; sin los planes cargados seria 0.
  if (!billingStore.plans.length) billingStore.fetchPlans().catch(() => {})
  await fleetStore.fetchAll()
})

/** Bicicletas AVAILABLE ancladas a una estacion. */
const availableAt = (bikePointId) =>
    fleetStore.bicycles.filter(
        (b) =>
            String(b.currentBikePointId) === String(bikePointId) &&
            b.status === BicycleStatus.AVAILABLE
    )

/** Solo estaciones operativas; se muestran aunque no tengan bicis (se deshabilitan). */
const stations = computed(() =>
    fleetStore.bikePoints.filter((bp) => bp.status === BikePointStatus.OPERATIONAL)
)

const bicyclesHere = computed(() =>
    selectedBikePoint.value ? availableAt(selectedBikePoint.value.bikePointId) : []
)

const pricePerKm = computed(() => billingStore.pricePerKm || 0.29)
const isPremium = computed(
    () => iamStore.currentUser?.plan === 'PRO' || iamStore.currentUser?.plan === 'pro'
)

const chooseStation = (bikePoint) => {
  selectedBikePoint.value = bikePoint
  selectedBicycle.value = null
  step.value = 2
}

const chooseBicycle = (bicycle) => {
  selectedBicycle.value = bicycle
  step.value = 3
}

const back = () => {
  if (step.value === 3) selectedBicycle.value = null
  if (step.value === 2) selectedBikePoint.value = null
  step.value = Math.max(1, step.value - 1)
}

const startTrip = async () => {
  if (starting.value || !selectedBicycle.value) return
  starting.value = true

  const bicycleId = String(selectedBicycle.value.bicycleId)
  const userId = String(iamStore.currentUser?.id ?? '')
  let created = null

  try {
    // a) viaje en PENDING
    created = await tripStore.addTrip(
        new Trip({ tripId: 'TRIP-' + Date.now(), userId, bicycleId })
    )

    // b) tomar la bicicleta (puede chocar con otro usuario)
    try {
      await fleetStore.unlockBicycle(bicycleId)
    } catch (unlockError) {
      await tripStore.deleteTrip(created).catch(() => {})
      created = null
      if (unlockError?.response?.status === 409) {
        toast.add({
          severity: 'warn',
          summary: t('trip.newTrip.taken'),
          detail: t('trip.newTrip.takenHint'),
          life: 4000
        })
        await fleetStore.fetchAll()
        selectedBicycle.value = null
        step.value = 2
        return
      }
      throw unlockError
    }

    // c) arrancar el viaje
    const active = await tripStore.startTrip(created)

    router.push({
      name: 'trip-management-map',
      query: {
        tripId: active.tripId,
        bicycleId,
        bikeCode: selectedBicycle.value.bikeCode,
        bikePointId: String(selectedBikePoint.value.bikePointId)
      }
    })
  } catch (error) {
    toast.add({
      severity: 'error',
      summary: t('common.error'),
      detail: error?.message ?? t('trip.newTrip.startError'),
      life: 4000
    })
  } finally {
    starting.value = false
  }
}
</script>

<template>
  <div class="p-4">
    <h1 class="text-2xl font-bold mb-1">{{ t('trip.newTrip.title') }}</h1>
    <p class="text-secondary mb-4">{{ t('trip.newTrip.subtitle') }}</p>

    <!-- Indicador de pasos -->
    <div class="flex align-items-center gap-2 mb-4">
      <template v-for="n in 3" :key="n">
        <span
            class="step-dot"
            :class="{ done: step > n, current: step === n }"
        >{{ n }}</span>
        <span v-if="n < 3" class="step-line" :class="{ done: step > n }"></span>
      </template>
    </div>

    <!-- Paso 1: estacion -->
    <section v-if="step === 1">
      <h2 class="text-lg font-semibold mb-3">{{ t('trip.newTrip.step1') }}</h2>

      <div v-if="fleetStore.loading" class="text-secondary">{{ t('common.loading') }}</div>

      <div v-else-if="!stations.length" class="text-secondary">
        {{ t('trip.newTrip.noStations') }}
      </div>

      <div v-else class="grid">
        <div v-for="bp in stations" :key="bp.bikePointId" class="col-12 md:col-4">
          <pv-card class="shadow-1 h-full">
            <template #title>
              <div class="flex justify-content-between align-items-start">
                <span class="text-base font-semibold">{{ bp.name }}</span>
                <pv-tag
                    :value="String(availableAt(bp.bikePointId).length)"
                    :severity="availableAt(bp.bikePointId).length ? 'success' : 'danger'"
                />
              </div>
            </template>
            <template #subtitle>
              <span class="text-sm">{{ bp.district }}</span>
            </template>
            <template #content>
              <p class="text-sm text-secondary mb-3">{{ bp.address }}</p>
              <pv-button
                  class="w-full"
                  :label="
                    availableAt(bp.bikePointId).length
                      ? t('trip.newTrip.chooseStation')
                      : t('trip.newTrip.noBikes')
                  "
                  :disabled="!availableAt(bp.bikePointId).length"
                  @click="chooseStation(bp)"
              />
            </template>
          </pv-card>
        </div>
      </div>
    </section>

    <!-- Paso 2: bicicleta -->
    <section v-else-if="step === 2">
      <h2 class="text-lg font-semibold mb-1">{{ t('trip.newTrip.step2') }}</h2>
      <p class="text-secondary mb-3">
        <i class="pi pi-map-marker mr-1"></i>{{ selectedBikePoint?.name }}
      </p>

      <div v-if="!bicyclesHere.length" class="text-secondary mb-3">
        {{ t('trip.newTrip.noBikes') }}
      </div>

      <div v-else class="grid">
        <div v-for="bike in bicyclesHere" :key="bike.bicycleId" class="col-12 md:col-4">
          <pv-card class="shadow-1 h-full">
            <template #title>
              <div class="flex justify-content-between align-items-center">
                <span class="text-base font-semibold">{{ bike.bikeCode }}</span>
                <pv-tag :value="t('trip.newTrip.available')" severity="success" />
              </div>
            </template>
            <template #content>
              <p class="text-sm text-secondary mb-1">
                {{ t('fleet.model') }}: {{ bike.model }}
              </p>
              <p class="text-sm text-secondary mb-3">
                {{ t('fleet.serialNumber') }}: {{ bike.serialNumber }}
              </p>
              <pv-button
                  class="w-full"
                  :label="t('trip.newTrip.chooseBike')"
                  @click="chooseBicycle(bike)"
              />
            </template>
          </pv-card>
        </div>
      </div>

      <pv-button
          class="mt-3"
          text
          icon="pi pi-arrow-left"
          :label="t('common.back')"
          @click="back"
      />
    </section>

    <!-- Paso 3: confirmar -->
    <section v-else>
      <h2 class="text-lg font-semibold mb-3">{{ t('trip.newTrip.step3') }}</h2>

      <pv-card class="shadow-1 mb-3" style="max-width: 32rem">
        <template #content>
          <div class="flex justify-content-between py-2 border-bottom-1 surface-border">
            <span class="text-secondary">{{ t('trip.newTrip.station') }}</span>
            <span class="font-semibold">{{ selectedBikePoint?.name }}</span>
          </div>
          <div class="flex justify-content-between py-2 border-bottom-1 surface-border">
            <span class="text-secondary">{{ t('trip.bike') }}</span>
            <span class="font-semibold">{{ selectedBicycle?.bikeCode }}</span>
          </div>
          <div class="flex justify-content-between py-2 border-bottom-1 surface-border">
            <span class="text-secondary">{{ t('fleet.model') }}</span>
            <span class="font-semibold">{{ selectedBicycle?.model }}</span>
          </div>
          <div class="flex justify-content-between py-2">
            <span class="text-secondary">{{ t('trip.newTrip.rate') }}</span>
            <span class="font-semibold">
              {{ isPremium ? t('trip.newTrip.included') : `S/ ${pricePerKm.toFixed(2)} / km` }}
            </span>
          </div>
        </template>
      </pv-card>

      <div class="flex gap-2">
        <pv-button
            text
            icon="pi pi-arrow-left"
            :label="t('common.back')"
            :disabled="starting"
            @click="back"
        />
        <pv-button
            icon="pi pi-play"
            :label="t('trip.newTrip.start')"
            :loading="starting"
            @click="startTrip"
        />
      </div>
    </section>
  </div>
</template>

<style scoped>
.step-dot {
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: 0.875rem;
  background: var(--surface-200, #e5e7eb);
  color: var(--text-color-secondary, #6b7280);
}

.step-dot.current {
  background: var(--primary-color, #7cb342);
  color: #fff;
}

.step-dot.done {
  background: var(--green-500, #22c55e);
  color: #fff;
}

.step-line {
  flex: 1;
  height: 2px;
  background: var(--surface-200, #e5e7eb);
  max-width: 4rem;
}

.step-line.done {
  background: var(--green-500, #22c55e);
}
</style>
