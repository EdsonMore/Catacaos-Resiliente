import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createGroup,
  createGroupPost,
  createPet,
  getGroupBoard,
  joinGroup,
  leaveGroup,
  listMyGroups,
  listPets,
  reportContent,
  resolvePet,
} from '@/api/endpoints';
import { useAppStore } from '@/store/app-store';
import { FRESH_LIVE_MS } from './shared';

// Grupos de apoyo y mascotas: necesitan conexión (son conversaciones entre vecinos, no datos críticos).

export function useMyGroups() {
  const token = useAppStore((s) => s.token);
  return useQuery({ queryKey: ['groups'], enabled: Boolean(token), queryFn: listMyGroups, staleTime: FRESH_LIVE_MS });
}

export function useGroupBoard(id: string) {
  return useQuery({ queryKey: ['group', id], enabled: Boolean(id), queryFn: () => getGroupBoard(id), refetchInterval: 20_000 });
}

export function useCreateGroup() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: createGroup, onSuccess: () => qc.invalidateQueries({ queryKey: ['groups'] }) });
}

export function useJoinGroup() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: joinGroup, onSuccess: () => qc.invalidateQueries({ queryKey: ['groups'] }) });
}

export function useLeaveGroup() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: leaveGroup, onSuccess: () => qc.invalidateQueries({ queryKey: ['groups'] }) });
}

export function usePostToGroup(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => createGroupPost(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['group', id] }),
  });
}

export function usePets() {
  const zoneId = useAppStore((s) => s.zoneId);
  return useQuery({ queryKey: ['pets', zoneId], enabled: Boolean(zoneId), queryFn: listPets, staleTime: FRESH_LIVE_MS });
}

export function useCreatePet() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: createPet, onSuccess: () => qc.invalidateQueries({ queryKey: ['pets'] }) });
}

export function useResolvePet() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: resolvePet, onSuccess: () => qc.invalidateQueries({ queryKey: ['pets'] }) });
}

export function useReportContent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: reportContent,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pets'] });
      qc.invalidateQueries({ queryKey: ['group'] });
    },
  });
}
