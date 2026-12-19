import { DoctorPortalClient } from "@/components/DoctorPortalClient";

export default async function DoctorPortalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <DoctorPortalClient token={token} />;
}
