export type CategoryField = {
  key: string;
  kind: "text" | "number" | "boolean";
  required: boolean;
  min?: number;
  max?: number;
  integer?: boolean;
};

const text = (key: string, required = false): CategoryField => ({
  key,
  kind: "text",
  required,
});

const number = (
  key: string,
  required = false,
  min?: number,
  max?: number,
  integer = true,
): CategoryField => ({ key, kind: "number", required, min, max, integer });

const boolean = (key: string, required = false): CategoryField => ({
  key,
  kind: "boolean",
  required,
});

const vehicleIdentity = [
  text("brand", true),
  text("model", true),
  number("modelYear", true, 1950),
];

const categoryFields: Record<
  string,
  { identity: CategoryField[]; specifications: CategoryField[] }
> = {
  cars: {
    identity: vehicleIdentity,
    specifications: [
      text("transmission", true),
      text("fuelType", true),
      number("seatingCapacity", true, 2, 12),
      number("mileage", false, 1, 100, false),
    ],
  },
  bikes: {
    identity: vehicleIdentity,
    specifications: [
      number("engineCapacity", true, 50, 3000),
      text("fuelType", true),
      text("transmission", true),
      boolean("helmetIncluded", true),
    ],
  },
  cameras: {
    identity: [text("brand", true), text("model", true)],
    specifications: [
      text("equipmentType", true),
      number("ageYears", false, 0, 100),
      number("ageMonths", false, 0, 11),
      number("resolution", false, 1, 200, false),
      text("sensorSize"),
      text("lensMount"),
      boolean("lensIncluded", true),
      number("batteryCount", false, 0, 20),
      boolean("chargingAdapterIncluded"),
      number("memoryCardCount", false, 0, 20),
      text("memoryCardCapacity"),
      boolean("extraLensAvailable"),
      number("extraLensDailyRent", false, 0, 100000, false),
    ],
  },
  marriage: {
    identity: [],
    specifications: [
      text("rentalItemType", true),
      text("size"),
      text("material"),
      text("color"),
      number("quantity", true, 1, 10000),
    ],
  },
  tools: {
    identity: [text("brand"), text("model")],
    specifications: [
      text("equipmentType", true),
      text("powerSource", true),
      number("powerRating", true, 1, 100000),
      text("workCapacity"),
      boolean("safetyGearIncluded", true),
    ],
  },
  properties: {
    identity: [],
    specifications: [
      text("propertyType", true),
      number("bedrooms", true, 0, 100),
      number("bathrooms", true, 1, 100),
      number("areaSquareFeet", true, 100, 1000000),
      text("furnishing", true),
      number("parkingSpaces", false, 0, 1000),
      number("guestCapacity", false, 1, 10000),
      boolean("airConditioning"),
    ],
  },
  mobiles: {
    identity: [text("brand", true), text("model", true)],
    specifications: [
      number("storageCapacity", true, 8, 2048),
      number("ram", true, 1, 128),
      text("operatingSystem", true),
      text("networkSupport", true),
      boolean("chargerIncluded"),
    ],
  },
  electronics: {
    identity: [text("brand", true), text("model", true)],
    specifications: [
      text("deviceType", true),
      number("powerRating", false, 1, 100000),
      text("capacity"),
      text("connectionType"),
      text("dimensions"),
    ],
  },
  furniture: {
    identity: [],
    specifications: [
      text("furnitureType", true),
      text("material", true),
      text("dimensions", true),
      number("seatingCapacity", false, 1, 1000),
      boolean("assemblyRequired"),
    ],
  },
  "sports-events": {
    identity: [],
    specifications: [
      text("equipmentType", true),
      text("sportOrEvent", true),
      text("size"),
      number("quantity", true, 1, 10000),
      number("participantCapacity", false, 1, 10000),
    ],
  },
  "commercial-vehicles": {
    identity: vehicleIdentity,
    specifications: [
      text("vehicleType", true),
      number("payloadCapacity", false, 1, 1000000),
      number("passengerSeats", true, 1, 1000),
      text("fuelType", true),
      text("transmission", true),
      boolean("driverIncluded", true),
    ],
  },
  "books-sports-hobbies": {
    identity: [],
    specifications: [
      text("itemType", true),
      text("authorOrMaker"),
      text("subject", true),
      text("language"),
      text("recommendedAge"),
      text("piecesIncluded"),
    ],
  },
  "services-events": {
    identity: [],
    specifications: [
      text("serviceType", true),
      number("audienceCapacity", true, 1, 100000),
      boolean("setupIncluded", true),
      boolean("operatorIncluded", true),
      text("powerRequirements"),
    ],
  },
};

const fallbackFields = [
  text("itemType", true),
  text("keyDetails", true),
];

type ValidationResult =
  | { success: true; values: Record<string, string | number | boolean> }
  | { success: false };

export function getCategoryIdentityFields(slug: string) {
  return categoryFields[slug]?.identity ?? [];
}

export function getCategorySpecificationFields(slug: string) {
  return categoryFields[slug]?.specifications ?? fallbackFields;
}

export function validateCategoryIdentity(
  slug: string,
  input: unknown,
): ValidationResult {
  const fields = getCategoryIdentityFields(slug);
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { success: false };
  }
  const record = input as Record<string, unknown>;
  return validateFields(
    fields,
    Object.fromEntries(fields.map((field) => [field.key, record[field.key]])),
  );
}

export function validateCategorySpecifications(
  slug: string,
  input: unknown,
): ValidationResult {
  return validateFields(getCategorySpecificationFields(slug), input);
}

function validateFields(fields: CategoryField[], input: unknown): ValidationResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { success: false };
  }

  const record = input as Record<string, unknown>;
  const allowedKeys = new Set(fields.map((field) => field.key));
  if (
    Object.entries(record).some(
      ([key, value]) => !allowedKeys.has(key) && value !== "" && value !== null,
    )
  ) {
    return { success: false };
  }

  const values: Record<string, string | number | boolean> = {};
  for (const field of fields) {
    const raw = record[field.key];
    if (
      raw === undefined ||
      raw === null ||
      (typeof raw === "string" && !raw.trim())
    ) {
      if (field.required) return { success: false };
      continue;
    }

    if (field.kind === "boolean") {
      if (raw === true || raw === "true") {
        values[field.key] = true;
      } else if (raw === false || raw === "false") {
        values[field.key] = false;
      } else {
        return { success: false };
      }
      continue;
    }

    if (field.kind === "number") {
      const value = typeof raw === "number" ? raw : Number(raw);
      const maximum =
        field.key === "modelYear" ? new Date().getFullYear() + 1 : field.max;
      if (
        !Number.isFinite(value) ||
        (field.integer && !Number.isInteger(value)) ||
        (field.min !== undefined && value < field.min) ||
        (maximum !== undefined && value > maximum)
      ) {
        return { success: false };
      }
      values[field.key] = value;
      continue;
    }

    if (typeof raw !== "string" || raw.trim().length > 180) {
      return { success: false };
    }
    const value = raw.trim();
    if (field.required && !value) return { success: false };
    if (value) values[field.key] = value;
  }

  return { success: true, values };
}
