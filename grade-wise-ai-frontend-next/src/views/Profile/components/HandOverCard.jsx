"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { FaCrown } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import { Button, FormDialog } from "@/components/ui/index.js";
import { loadFirebaseAuth } from "@/config/firebase.js";
import { fetchAdminUsersAPI, handOverAPI } from "@/features/admin/api.js";
import { confirmWithGoogle } from "@/features/auth/bootstrap.js";
import useAuthStore from "@/features/auth/store.js";
import { getHandOverSchema } from "@/schemas/handOverSchema.js";

/** Only for the super admin: gives the role to an admin, who then is the only one to have it. */
export default function HandOverCard({ user }) {
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const { data: admins } = useQuery({
    queryKey: ["hand-over-admins", user.id],
    queryFn: async () => (await fetchAdminUsersAPI({ role: "admin", status: "active", limit: 200 })).data.users,
    staleTime: 0,
  });
  const candidates = admins?.filter(({ verified }) => verified) ?? [];
  const usesGoogle = user.provider === "google";

  useEffect(() => {
    if (usesGoogle) loadFirebaseAuth();
  }, [usesGoogle]);

  const handOver = async ({ userId, password }) => {
    const proof = usesGoogle ? { idToken: await confirmWithGoogle() } : { password };
    await handOverAPI(Number(userId), proof);
    setIsOpen(false);
    toast.success("The super admin role was handed over. You are now an admin.");
    queryClient.clear();
    await useAuthStore.getState().fetchMe();
  };

  return (
    <section aria-labelledby="hand-over-title" className={cn(card, "p-5 sm:p-6")}>
      <h2 id="hand-over-title" className="flex items-center gap-2 text-lg font-semibold text-foreground">
        <FaCrown className="size-4 text-primary" aria-hidden="true" />
        Super admin role
      </h2>
      <p className="mt-2 text-sm text-muted-foreground text-pretty">
        There is always exactly one super admin. Only you manage admins and erase personal data. You can hand this role over
        to an admin; you then become an admin yourself, and only the new super admin can give it back.
      </p>
      {admins && candidates.length === 0 && (
        <p className="mt-3 text-sm text-secondary-foreground">There is no active admin yet. Add one on the Users page first.</p>
      )}
      <Button type="button" variant="secondary" className="mt-4" onClick={() => setIsOpen(true)} disabled={candidates.length === 0}>
        Hand over the role
      </Button>

      {isOpen && (
        <FormDialog
          title="Hand over the super admin role"
          subtitle="This happens at once. You cannot take it back yourself."
          icon={<FaCrown aria-hidden="true" />}
          fields={[
            {
              name: "userId",
              label: "New super admin",
              options: [
                { value: "", label: "Choose an admin" },
                ...candidates.map(({ id, name, email }) => ({ value: String(id), label: `${name} (${email})` })),
              ],
            },
            ...(usesGoogle ? [] : [{ name: "password", label: "Your password", type: "password", autoComplete: "current-password" }]),
          ]}
          schema={getHandOverSchema(usesGoogle)}
          initialValues={{ userId: "", password: "" }}
          submitLabel={usesGoogle ? "Confirm with Google" : "Hand over"}
          onSubmit={handOver}
          onClose={() => setIsOpen(false)}
        >
          {usesGoogle && (
            <p className="text-sm text-muted-foreground">Google asks you to sign in once more, to make sure that it is you.</p>
          )}
        </FormDialog>
      )}
    </section>
  );
}
