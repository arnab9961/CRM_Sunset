import { PermissionGate } from "@/components/auth/PermissionGate";
import { RolePermissionsView } from "@/components/settings/RolePermissionsView";

export default async function RolePermissionsPage({
  params,
}: {
  params: Promise<{ roleId: string }>;
}) {
  const { roleId } = await params;
  return (
    <PermissionGate group="roles_permissions">
      <RolePermissionsView roleId={roleId} />
    </PermissionGate>
  );
}
