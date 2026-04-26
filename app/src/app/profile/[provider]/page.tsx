import { ProfilePageContent } from "~/components/ProfilePageContent";

interface ProviderProfilePageProps {
  params: Promise<{ provider: string }>;
}

export default async function ProviderProfilePage({
  params,
}: ProviderProfilePageProps) {
  const { provider } = await params;
  return <ProfilePageContent providerAddress={provider} />;
}
