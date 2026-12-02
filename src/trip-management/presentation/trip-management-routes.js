// Lazy-loaded components
const tripList = () => import('./views/trip-list.vue');
const tripMap = () => import('./views/trip-map-view.vue'); // <-- 1. Importar la vista del mapa
const newTrip = () => import('./views/new-trip-view.vue');  // <-- Asistente de nuevo viaje

const tripManagementRoutes = [
    {
        path: 'Trips',
        name: 'trip-management-trips',
        component: tripList,
        meta: { title: 'Mis Viajes', requiresAuth: true }
    },
    {
        path: 'new',
        name: 'trip-management-new',
        component: newTrip,
        meta: { title: 'Nuevo Viaje', requiresAuth: true }
    },
    {
        path: 'map',
        name: 'trip-management-map',
        component: tripMap, // <-- 2. Vista con mapa y métricas en vivo
        meta: { title: 'Viaje en Curso', requiresAuth: true }
    }
];

export default tripManagementRoutes;