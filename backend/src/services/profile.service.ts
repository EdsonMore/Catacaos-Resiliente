import { AppError } from '../middlewares/errorHandler';
import type { SaveMyLocationDTO } from '../utils/validators';
import { clearZoneCache } from './zoneAccess';
import { isWithinServiceArea, OUTSIDE_SERVICE_AREA_MESSAGE } from '../utils/serviceArea';
import { supabaseAdmin } from '../config/supabase';

export class ProfileService {
  /**
   * Guarda la ubicación del vecino en su cuenta (con service_role: el cliente nunca toca user_metadata).
   * Solo se acepta un punto dentro de un distrito atendido. Si cae en otro distrito que el de su zona
   * actual, el vecino pasa a la zona de ese distrito.
   */
  public async saveUserLocation(userId: string, dto: SaveMyLocationDTO): Promise<SaveMyLocationDTO> {
    if (!isWithinServiceArea({ lat: dto.lat, lng: dto.lng })) {
      throw new AppError(OUTSIDE_SERVICE_AREA_MESSAGE, 400);
    }

    const { data: current, error: getError } = await supabaseAdmin.auth.admin.getUserById(userId);
    if (getError || !current.user) {
      throw new AppError('No se encontró tu cuenta.', 404);
    }

    const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      user_metadata: {
        ...current.user.user_metadata,
        location_lat: dto.lat,
        location_lng: dto.lng,
        location_address: dto.address.trim(),
      },
    });
    if (authError) {
      throw new AppError('No se pudo guardar tu ubicación.', 500);
    }

    // La base decide la zona con public.zones.boundary: sumar un distrito no toca código.
    const { data: zoneId } = await supabaseAdmin.rpc('fn_zona_por_ubicacion', { p_lat: dto.lat, p_lng: dto.lng });
    if (zoneId) {
      await supabaseAdmin.from('users').update({ zone_id: zoneId }).eq('id', userId);
      clearZoneCache();
    }

    return { lat: dto.lat, lng: dto.lng, address: dto.address.trim() };
  }
}

export const profileService = new ProfileService();
