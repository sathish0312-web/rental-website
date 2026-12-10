import { VendorListingStepPage } from "@/components/vendor-listing-step-page";

export default function StepFivePage(props: {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<{ draft?: string }>;
}) {
  return <VendorListingStepPage {...props} step={5} />;
}
