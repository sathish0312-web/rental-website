"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

const districts = [
  ["ALL", "All Tamil Nadu"],
  ["CHENNAI", "Chennai"],
  ["MADURAI", "Madurai"],
  ["COIMBATORE", "Coimbatore"],
  ["TIRUCHIRAPPALLI", "Tiruchirappalli"],
  ["SALEM", "Salem"],
  ["TIRUNELVELI", "Tirunelveli"],
  ["ERODE", "Erode"],
  ["VELLORE", "Vellore"],
] as const;

export function DistrictSelector({ initialDistrict }: { initialDistrict: string }) {
  const t = useTranslations("Navigation");
  const districtT = useTranslations("Districts");
  const [district, setDistrict] = useState(initialDistrict);

  function updateDistrict(value: string) {
    setDistrict(value);
    window.localStorage.setItem("nammaRentDistrict", value);
    document.cookie = `nammaRentDistrict=${value}; path=/; max-age=31536000; samesite=lax`;
    window.location.reload();
  }

  return (
    <label className="site-header__district flex items-center gap-2 rounded-full bg-white/10 px-3 py-2 text-sm text-white">
      <span aria-hidden="true" className="text-[#f0c77d]">
        ⌖
      </span>
      <span className="sr-only">{t("chooseDistrict")}</span>
      <select
        aria-label={t("chooseDistrict")}
        className="max-w-40 cursor-pointer bg-transparent font-medium text-white outline-none [&>option]:text-[#102b38]"
        value={district}
        onChange={(event) => updateDistrict(event.target.value)}
      >
        {districts.map(([code]) => (
          <option value={code} key={code}>
            {districtT(code)}
          </option>
        ))}
      </select>
    </label>
  );
}
