import { apiRequest } from './client';
import type { ExperienceDetail } from './types';

export const experiencesApi = {
  getById(id: string): Promise<ExperienceDetail> {
    return apiRequest(`/experiences/${id}`, { auth: true });
  },
};
