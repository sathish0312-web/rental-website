import { VendorListingStepPage } from "@/components/vendor-listing-step-page";

export default function StepOnePage(props: {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<{ draft?: string }>;
}) {
  return <VendorListingStepPage {...props} step={1} />;
}
