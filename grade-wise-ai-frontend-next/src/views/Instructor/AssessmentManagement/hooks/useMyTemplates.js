import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createTemplateApi,
  deleteTemplateApi,
  fetchTemplatesApi,
  renameTemplateApi,
} from "@/features/assessments/api.js";
import useAuthStore from "@/features/auth/store.js";

/** The instructor's own assessment templates. Each action rejects with the server's error. */
export default function useMyTemplates() {
  const userId = useAuthStore((state) => state.user?.id);
  const queryClient = useQueryClient();
  const queryKey = ["assessment-templates", userId];
  const query = useQuery({
    queryKey,
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data } = (await fetchTemplatesApi()).data;
      return Array.isArray(data) ? data : [];
    },
  });
  const refresh = { onSuccess: () => queryClient.invalidateQueries({ queryKey }) };

  const create = useMutation({ mutationFn: createTemplateApi, ...refresh });
  const rename = useMutation({ mutationFn: ({ id, name }) => renameTemplateApi(id, name), ...refresh });
  const remove = useMutation({ mutationFn: deleteTemplateApi, ...refresh });

  return {
    templates: query.data ?? [],
    hasFailed: query.isError,
    reload: query.refetch,
    create: create.mutateAsync,
    rename: (id, name) => rename.mutateAsync({ id, name }),
    remove: remove.mutateAsync,
  };
}
