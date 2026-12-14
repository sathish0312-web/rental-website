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
