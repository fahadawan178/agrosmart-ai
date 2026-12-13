import { useQuery } from '@tanstack/react-query';
import api from '../services/api';
import { asArray } from '../utils/helpers';

export function useApiList(key, url, params) {
  return useQuery({
    queryKey: [key, params || {}],
    queryFn: async () => asArray((await api.get(url, { params })).data),
  });
}
export const useFarms = () => useApiList('farms', '/farms');
export const useFields = (farmId) => useApiList('fields', '/fields', farmId ? { farm_id: farmId } : undefined);
export const useCrops = (status) => useApiList('crops', '/crops', status ? { status } : undefined);
