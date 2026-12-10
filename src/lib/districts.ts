export const districts = [
  { value: "CHENNAI", label: "Chennai" },
  { value: "MADURAI", label: "Madurai" },
  { value: "COIMBATORE", label: "Coimbatore" },
  { value: "TIRUCHIRAPPALLI", label: "Tiruchirappalli" },
  { value: "SALEM", label: "Salem" },
  { value: "TIRUNELVELI", label: "Tirunelveli" },
  { value: "ERODE", label: "Erode" },
  { value: "VELLORE", label: "Vellore" },
] as const;

export function getDistrictLabel(value: string) {
  return districts.find((district) => district.value === value)?.label ?? value;
}
