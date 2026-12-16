import assert from "node:assert/strict";
import test from "node:test";
import {
  getCategoryIdentityFields,
  getCategorySpecificationFields,
  validateCategoryIdentity,
  validateCategorySpecifications,
} from "../src/lib/category-specifications";

test("property listings collect property details instead of vehicle identity", () => {
  assert.deepEqual(getCategoryIdentityFields("properties"), []);
  const identity = validateCategoryIdentity("properties", {
    brand: "Legacy value",
    model: "Legacy value",
    modelYear: 2020,
  });
  assert.equal(identity.success, true);
  if (identity.success) assert.deepEqual(identity.values, {});
  const fields = getCategorySpecificationFields("properties");
  assert.ok(fields.some((field) => field.key === "propertyType"));
  assert.ok(fields.some((field) => field.key === "areaSquareFeet"));
  assert.ok(!fields.some((field) => field.key === "fuelType"));

  const result = validateCategorySpecifications("properties", {
    propertyType: "Apartment",
    bedrooms: "2",
    bathrooms: "1",
    areaSquareFeet: "950",
    furnishing: "Semi-furnished",
    airConditioning: "true",
  });
  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.values.areaSquareFeet, 950);
    assert.equal(result.values.airConditioning, true);
  }
});

test("required category-specific details and numeric ranges are validated", () => {
  assert.equal(
    validateCategoryIdentity("cars", {
      brand: "Maruti",
      model: "Swift",
      modelYear: 2022,
    }).success,
    true,
  );
  assert.equal(
    validateCategorySpecifications("cars", {
      transmission: "Manual",
      fuelType: "Petrol",
      seatingCapacity: "5",
      mileage: "0",
    }).success,
    false,
  );
});

test("camera listings accept optional age, accessories, and extra-lens pricing", () => {
  const camera = {
    equipmentType: "Mirrorless camera",
    ageYears: "2",
    ageMonths: "3",
    batteryCount: "2",
    chargingAdapterIncluded: "true",
    memoryCardCount: "1",
    memoryCardCapacity: "64 GB",
    lensIncluded: "true",
    extraLensAvailable: "true",
    extraLensDailyRent: "250.5",
  };
  const result = validateCategorySpecifications("cameras", camera);
  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.values.batteryCount, 2);
    assert.equal(result.values.extraLensDailyRent, 250.5);
  }
  assert.equal(
    validateCategorySpecifications("cameras", {
      ...camera,
      extraLensDailyRent: "",
    }).success,
    true,
  );
  assert.equal(
    validateCategorySpecifications("cameras", {
      equipmentType: "Mirrorless camera",
      lensIncluded: "true",
    }).success,
    true,
  );
  assert.equal(
    validateCategorySpecifications("furniture", {
      furnitureType: "Chair",
      material: "Wood",
      dimensions: "45 x 45 cm",
    }).success,
    true,
  );
  assert.equal(
    validateCategorySpecifications("mobiles", {
      storageCapacity: "128",
      ram: "8",
      operatingSystem: "Android",
      networkSupport: "5G",
    }).success,
    true,
  );
});

test("tool listings require their power rating in watts", () => {
  const required = {
    equipmentType: "Welding machine",
    powerSource: "Electric",
    workCapacity: "Arc welding",
    safetyGearIncluded: "true",
  };
  assert.equal(validateCategorySpecifications("tools", required).success, false);
  assert.equal(
    validateCategorySpecifications("tools", {
      ...required,
      powerRating: "2400",
    }).success,
    true,
  );
});
