import { PublicShowcaseView } from '@/components/PublicShowcaseView';
import { getPublicShowcaseBundle } from '@/lib/server/gasClient';

export const revalidate = 60;

export default async function PublicHomePage() {
  const result = await getPublicShowcaseBundle();
  const profile = result.data?.publicProfile || {};
  const projects = result.data?.publicProjects || [];
  const experience = result.data?.publicExperience || [];
  const writings = result.data?.writings || [];
  const roadmaps = result.data?.publicRoadmaps || [];
  const notes = result.data?.publicNotes || [];
  const gallery = result.data?.publicGallery || [];

  return (
    <PublicShowcaseView
      initialProfile={profile}
      initialProjects={projects}
      initialExperience={experience}
      initialWritings={writings}
      initialRoadmaps={roadmaps}
      initialNotes={notes}
      initialGallery={gallery}
    />
  );
}
