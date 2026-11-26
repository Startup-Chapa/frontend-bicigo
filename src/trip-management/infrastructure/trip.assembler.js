import {Trip} from "../domain/model/trip.entity.js";

/**
 * Maps Trip resources into domain entities.
 *
 * @class TripAssembler
 */
export class TripAssembler {
    static toEntityFromResource(resource) {
        return new Trip({...resource});
    }

    /**
     * Maps a Trip entity into the resource expected by the backend.
     * The backend declares userId/bicycleId/tripId as string, so numeric ids
     * (e.g. currentUser.id = 5) must be sent as "5" or ASP.NET returns 400.
     */
    static toResourceFromEntity(entity) {
        return {
            id: entity.id ?? 0,
            tripId: entity.tripId != null ? String(entity.tripId) : '',
            userId: entity.userId != null ? String(entity.userId) : '',
            bicycleId: entity.bicycleId != null ? String(entity.bicycleId) : '',
            startedAt: entity.startedAt,
            finishedAt: entity.finishedAt,
            distanceKm: Number(entity.distanceKm) || 0,
            status: entity.status,
            totalCost: Number(entity.totalCost) || 0
        };
    }

    static toEntitiesFromResponse(response) {
        if (response.status !== 200) {
            console.error(`${response.status}, ${response.statusText}`);
            return [];
        }
        const resources = response.data instanceof Array ? response.data : response.data['trips'];
        return resources.map(resource => this.toEntityFromResource(resource));
    }
}
