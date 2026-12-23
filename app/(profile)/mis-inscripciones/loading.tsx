import { MyRegistrationsSkeleton } from "@/presentation/profile/components/my-registrations/MyRegistrationsSkeleton";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 lg:px-9 lg:py-9">
      <MyRegistrationsSkeleton />
    </div>
  );
}
