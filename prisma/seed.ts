import { PrismaClient, type District } from "@prisma/client";
import { hash } from "bcryptjs";
import { encryptBookingOtp } from "../src/lib/booking-otp";
import { getDatabaseUrlForPrisma } from "../src/lib/database-url";
import { DEFAULT_SUBSCRIPTION_PLANS } from "../src/lib/subscription-plans";
import { defaultCategories as categories } from "./default-categories";

const databaseUrl = getDatabaseUrlForPrisma();
const prisma = new PrismaClient({
  ...(databaseUrl ? { datasources: { db: { url: databaseUrl } } } : {}),
});
const password = process.env.SEED_DEMO_PASSWORD;

const districtNames: District[] = [
  "CHENNAI",
  "MADURAI",
  "COIMBATORE",
  "TIRUCHIRAPPALLI",
  "SALEM",
  "TIRUNELVELI",
  "ERODE",
  "VELLORE",
];

const districtAreas: Record<District, string[]> = {
  CHENNAI: ["Adyar", "Anna Nagar", "Velachery"],
  MADURAI: ["Anna Nagar", "KK Nagar", "Tallakulam"],
  COIMBATORE: ["RS Puram", "Peelamedu", "Saibaba Colony"],
  TIRUCHIRAPPALLI: ["Srirangam", "Cantonment", "Thillai Nagar"],
  SALEM: ["Fairlands", "Hasthampatti", "Ammapet"],
  TIRUNELVELI: ["Palayamkottai", "Vannarpettai", "Maharaja Nagar"],
  ERODE: ["Perundurai Road", "Teachers Colony", "Thindal"],
  VELLORE: ["Katpadi", "Sathuvachari", "Gandhi Nagar"],
};

const productExamples: Record<string, Array<{ title: string; brand: string; model: string; rent: number; deposit: number }>> = {
  cars: [
    { title: "Comfortable city sedan", brand: "Hyundai", model: "Verna", rent: 2800, deposit: 8000 },
    { title: "Family weekend SUV", brand: "Kia", model: "Carens", rent: 3600, deposit: 10000 },
    { title: "Premium self-drive hatchback", brand: "Maruti", model: "Baleno", rent: 2200, deposit: 7000 },
    { title: "Spacious wedding day car", brand: "Toyota", model: "Innova Crysta", rent: 5200, deposit: 15000 },
  ],
  bikes: [
    { title: "Classic city motorcycle", brand: "Royal Enfield", model: "Classic 350", rent: 850, deposit: 4000 },
    { title: "Lightweight commuter bike", brand: "Honda", model: "SP 125", rent: 500, deposit: 2500 },
    { title: "Adventure touring motorcycle", brand: "Yamaha", model: "FZ-X", rent: 900, deposit: 4500 },
    { title: "Easy city scooter", brand: "TVS", model: "Ntorq 125", rent: 550, deposit: 2500 },
  ],
  cameras: [
    { title: "Creator DSLR camera kit", brand: "Canon", model: "EOS 90D", rent: 1800, deposit: 6000 },
    { title: "Full-frame mirrorless body", brand: "Sony", model: "A7 III", rent: 3200, deposit: 10000 },
    { title: "Portrait prime lens", brand: "Sigma", model: "35mm f/1.4", rent: 1200, deposit: 5000 },
    { title: "Compact aerial filming drone", brand: "DJI", model: "Mini 3 Pro", rent: 2400, deposit: 8000 },
  ],
  marriage: [
    { title: "Traditional brass kuthu vilakku set", brand: "Thanjavur Brass", model: "Temple Pair", rent: 700, deposit: 2500 },
    { title: "Floral wedding mandapam decor", brand: "Aalayam", model: "Classic Set", rent: 6500, deposit: 12000 },
    { title: "Bridal jewellery rental set", brand: "Nakshatra", model: "Temple Collection", rent: 1800, deposit: 8000 },
    { title: "Reception stage lighting kit", brand: "ProLite", model: "Warm Glow 8", rent: 2200, deposit: 5000 },
  ],
  tools: [
    { title: "Portable inverter welding machine", brand: "BOSCH", model: "WeldPro 200", rent: 950, deposit: 4000 },
    { title: "Heavy duty rotary hammer drill", brand: "Makita", model: "HR2470", rent: 600, deposit: 3000 },
    { title: "Metal cutting machine", brand: "DeWalt", model: "D28730", rent: 750, deposit: 3500 },
    { title: "Professional pressure washer", brand: "Karcher", model: "K4 Compact", rent: 850, deposit: 3000 },
  ],
  properties: [
    { title: "Bright two-bedroom family home", brand: "Namma Homes", model: "2 BHK", rent: 2400, deposit: 10000 },
    { title: "Intimate celebration mandapam", brand: "Vaigai Venues", model: "Hall 120", rent: 8500, deposit: 15000 },
    { title: "Furnished guest flat near the city", brand: "Urban Nest", model: "Studio Plus", rent: 1800, deposit: 7000 },
    { title: "Street-front retail shop space", brand: "CitySquare", model: "Shop 350", rent: 3000, deposit: 12000 },
  ],
  mobiles: [
    { title: "Flagship smartphone for your trip", brand: "Apple", model: "iPhone 14", rent: 900, deposit: 7000 },
    { title: "Android phone with pro camera", brand: "Samsung", model: "Galaxy S23", rent: 750, deposit: 6000 },
    { title: "Compact phone for a short project", brand: "Google", model: "Pixel 7a", rent: 600, deposit: 4500 },
    { title: "5G phone and creator accessories", brand: "OnePlus", model: "12R", rent: 650, deposit: 5000 },
  ],
  electronics: [
    { title: "Portable projector for movie night", brand: "Epson", model: "CO-FH02", rent: 1200, deposit: 5000 },
    { title: "Party-ready wireless speaker", brand: "JBL", model: "PartyBox 110", rent: 900, deposit: 4000 },
    { title: "Large screen smart television", brand: "LG", model: "UQ75 55-inch", rent: 1400, deposit: 6000 },
    { title: "Professional PA sound system", brand: "Yamaha", model: "StagePas 400BT", rent: 1800, deposit: 7000 },
  ],
  furniture: [
    { title: "Six-seat dining table for events", brand: "WoodCraft", model: "Teak 6", rent: 500, deposit: 3000 },
    { title: "Comfortable three-seat sofa", brand: "HomeTown", model: "Luna", rent: 700, deposit: 4000 },
    { title: "Folding chairs for a gathering", brand: "EventEase", model: "Classic 20", rent: 350, deposit: 2000 },
    { title: "Queen bed with mattress", brand: "Wakefit", model: "Ortho Plus", rent: 550, deposit: 3500 },
  ],
  "sports-events": [
    { title: "Cricket kit for weekend matches", brand: "SG", model: "Club Set", rent: 450, deposit: 2000 },
    { title: "Badminton doubles court kit", brand: "Yonex", model: "Astrox Set", rent: 350, deposit: 1800 },
    { title: "Outdoor event canopy and seating", brand: "ShelterPro", model: "20x20", rent: 1800, deposit: 6000 },
    { title: "Portable stage platform sections", brand: "StageCraft", model: "Modular 4", rent: 2400, deposit: 7000 },
  ],
};

async function main() {
  if (!password || password.length < 12 || password.toLowerCase().includes("replace")) {
    throw new Error(
      "Set SEED_DEMO_PASSWORD to a unique password of at least 12 characters that does not contain 'replace'.",
    );
  }

  const passwordHash = await hash(password, 12);
  const admin = await prisma.user.upsert({
    where: { email: "admin@nammarent.test" },
    update: { passwordHash, role: "ADMIN", status: "ACTIVE" },
    create: {
      name: "Rent Bee Administrator",
      email: "admin@nammarent.test",
      mobile: "9876500000",
      passwordHash,
      role: "ADMIN",
    },
  });

  const subscriptionPlans = await Promise.all(
    DEFAULT_SUBSCRIPTION_PLANS.map((plan) =>
      prisma.subscriptionPlan.upsert({
        where: { slug: plan.slug },
        update: {},
        create: plan,
      }),
    ),
  );

  const vendorSeeds = [
    { email: "chennai@shops.nammarent.test", mobile: "9876500001", shopName: "Marina Mobility", ownerName: "Arun Kumar", district: "CHENNAI" as const, area: "Adyar", approved: true },
    { email: "madurai@shops.nammarent.test", mobile: "9876500002", shopName: "Vaigai Rentals", ownerName: "Meena Selvam", district: "MADURAI" as const, area: "Anna Nagar", approved: true },
    { email: "coimbatore@shops.nammarent.test", mobile: "9876500003", shopName: "Kovai Gear House", ownerName: "Karthik Raj", district: "COIMBATORE" as const, area: "RS Puram", approved: true },
    { email: "salem@shops.nammarent.test", mobile: "9876500004", shopName: "Salem Tool Library", ownerName: "Priya Devi", district: "SALEM" as const, area: "Fairlands", approved: false },
    { email: "erode@shops.nammarent.test", mobile: "9876500005", shopName: "Erode Event Works", ownerName: "Sathish Kumar", district: "ERODE" as const, area: "Thindal", approved: false },
  ];

  const vendors = [];
  for (let index = 0; index < vendorSeeds.length; index += 1) {
    const seed = vendorSeeds[index];
    const user = await prisma.user.upsert({
      where: { email: seed.email },
      update: { passwordHash, role: "VENDOR", status: "ACTIVE" },
      create: {
        name: seed.ownerName,
        email: seed.email,
        mobile: seed.mobile,
        passwordHash,
        role: "VENDOR",
      },
    });
    const vendor = await prisma.vendor.upsert({
      where: { userId: user.id },
      update: {
        shopName: seed.shopName,
        ownerName: seed.ownerName,
        district: seed.district,
        area: seed.area,
        kycStatus: seed.approved ? "APPROVED" : "PENDING",
        aadhaarPanLast4: `${1450 + index}`,
      },
      create: {
        userId: user.id,
        shopName: seed.shopName,
        ownerName: seed.ownerName,
        district: seed.district,
        area: seed.area,
        streetAddress: `${index + 10}, Main Road, ${seed.area}, Tamil Nadu`,
        payoutUpi: `${seed.mobile}@upi`,
        aadhaarPanLast4: `${1450 + index}`,
        rightsAgreementAt: new Date(),
        kycStatus: seed.approved ? "APPROVED" : "PENDING",
      },
    });
    vendors.push(vendor);

    const certificateTypes = ["RENTAL_CERTIFICATE", "AADHAAR"] as const;
    for (const type of certificateTypes) {
      await prisma.vendorCertificate.upsert({
        where: { vendorId_type: { vendorId: vendor.id, type } },
        update: {
          reviewStatus: seed.approved ? "APPROVED" : "PENDING",
        },
        create: {
          vendorId: vendor.id,
          type,
          storageKey: `private/demo/${vendor.id}/${type.toLowerCase()}.pdf`,
          originalName:
            type === "AADHAAR"
              ? "identity-record.pdf"
              : "rental-certificate.pdf",
          mimeType: "application/pdf",
          reviewStatus: seed.approved ? "APPROVED" : "PENDING",
        },
      });
    }

    const existingSubscription = await prisma.vendorSubscription.findFirst({
      where: { vendorId: vendor.id },
    });
    if (seed.approved && !existingSubscription) {
      await prisma.vendorSubscription.create({
        data: {
          vendorId: vendor.id,
          planId: subscriptionPlans[0].id,
          status: "ACTIVE",
          amount: 100,
          billingCycle: "MONTHLY",
          startsAt: new Date(),
          renewsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      });
    } else if (existingSubscription && !existingSubscription.planId) {
      await prisma.vendorSubscription.update({
        where: { id: existingSubscription.id },
        data: { planId: subscriptionPlans[0].id },
      });
    }
  }

  const categoryRecords = [];
  for (let sortOrder = 0; sortOrder < categories.length; sortOrder += 1) {
    const category = categories[sortOrder];
    categoryRecords.push(
      await prisma.category.upsert({
        where: { slug: category.slug },
        update: {
          name: category.name,
          nameTa: category.nameTa,
          description: category.description,
          icon: category.icon,
          isVisible: true,
          sortOrder,
        },
        create: { ...category, sortOrder, isVisible: true },
      }),
    );
  }

  let productNumber = 0;
  for (
    let categoryIndex = 0;
    categoryIndex < categoryRecords.length;
    categoryIndex += 1
  ) {
    const category = categoryRecords[categoryIndex];
    const examples = productExamples[category.slug] ?? [];
    for (let itemIndex = 0; itemIndex < examples.length; itemIndex += 1) {
      const example = examples[itemIndex];
      const district = districtNames[productNumber % districtNames.length];
      const vendor = vendors[productNumber % vendors.length];
      const productId = `seed-${category.slug}-${itemIndex + 1}`;
      const isPublishedVendor = vendor.kycStatus === "APPROVED";
      await prisma.product.upsert({
        where: { id: productId },
        update: {
          vendorId: vendor.id,
          categoryId: category.id,
          district,
          status: isPublishedVendor ? "ACTIVE" : "DRAFT",
        },
        create: {
          id: productId,
          vendorId: vendor.id,
          categoryId: category.id,
          district,
          title: example.title,
          brand: example.brand,
          model: example.model,
          modelYear: 2023 + (itemIndex % 3),
          description: `${example.title}, available from a locally verified Tamil Nadu rental shop.`,
          condition: itemIndex === 0 ? "LIKE_NEW" : "GOOD",
          specs: { category: category.slug, district, checked: true },
          accessories: ["Standard kit", "Care instructions"],
          dailyRent: example.rent,
          securityDeposit: example.deposit,
          minRentalDays: 1,
          stock: 1 + (itemIndex % 2),
          area: districtAreas[district][categoryIndex % districtAreas[district].length],
          deliveryAvailable: itemIndex % 2 === 0,
          deliveryFee: itemIndex % 2 === 0 ? 250 : 0,
          imageUrls: [],
          status: isPublishedVendor ? "ACTIVE" : "DRAFT",
          availability: "AVAILABLE",
        },
      });
      productNumber += 1;
    }
  }

  const customer = await prisma.user.upsert({
    where: { email: "customer@nammarent.test" },
    update: { passwordHash, role: "CUSTOMER", status: "ACTIVE" },
    create: {
      name: "Demo Customer",
      email: "customer@nammarent.test",
      mobile: "9876500009",
      passwordHash,
      role: "CUSTOMER",
    },
  });

  const featuredProduct = await prisma.product.findUniqueOrThrow({
    where: { id: "seed-cars-1" },
  });
  const bookingDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
  const bookingEndDate = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
  const booking = await prisma.booking.upsert({
    where: { id: "seed-booking-completed" },
    update: {},
    create: {
      id: "seed-booking-completed",
      customerId: customer.id,
      vendorId: featuredProduct.vendorId,
      productId: featuredProduct.id,
      startDate: bookingDate,
      endDate: bookingEndDate,
      rentalDays: 2,
      rentAmount: 5600,
      depositAmount: 8000,
      deliveryFee: 250,
      commissionAmount: 560,
      vendorPayoutAmount: 5290,
      status: "COMPLETED",
      detailsUnlockedAt: bookingDate,
    },
  });

  await prisma.transaction.upsert({
    where: { providerOrderId: "seed-order-booking" },
    update: {},
    create: {
      userId: customer.id,
      bookingId: booking.id,
      type: "BOOKING_PAYMENT",
      status: "SUCCEEDED",
      amount: 560,
      provider: "demo",
      providerOrderId: "seed-order-booking",
      providerPaymentId: "seed-payment-booking",
      verifiedAt: bookingDate,
    },
  });

  const activeProduct = await prisma.product.findUniqueOrThrow({
    where: { id: "seed-cars-2" },
  });
  const activeStart = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  const activeEnd = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
  const activePickupOtp = "4821";
  const activeReturnOtp = "7314";
  const activeBooking = await prisma.booking.upsert({
    where: { id: "seed-booking-paid" },
    update: {
      pickupOtpHash: await hash(activePickupOtp, 12),
      pickupOtpCiphertext: encryptBookingOtp(activePickupOtp),
      returnOtpHash: await hash(activeReturnOtp, 12),
      returnOtpCiphertext: encryptBookingOtp(activeReturnOtp),
    },
    create: {
      id: "seed-booking-paid",
      customerId: customer.id,
      vendorId: activeProduct.vendorId,
      productId: activeProduct.id,
      startDate: activeStart,
      endDate: activeEnd,
      rentalDays: 2,
      rentAmount: 7200,
      depositAmount: 10000,
      deliveryFee: 250,
      commissionAmount: 720,
      vendorPayoutAmount: 6730,
      status: "PAID",
      pickupOtpHash: await hash(activePickupOtp, 12),
      pickupOtpCiphertext: encryptBookingOtp(activePickupOtp),
      returnOtpHash: await hash(activeReturnOtp, 12),
      returnOtpCiphertext: encryptBookingOtp(activeReturnOtp),
      detailsUnlockedAt: new Date(),
    },
  });
  await prisma.transaction.upsert({
    where: { providerOrderId: "seed-order-active-booking" },
    update: {},
    create: {
      userId: customer.id,
      bookingId: activeBooking.id,
      type: "BOOKING_PAYMENT",
      status: "SUCCEEDED",
      amount: 720,
      provider: "demo",
      providerOrderId: "seed-order-active-booking",
      providerPaymentId: "seed-payment-active-booking",
      verifiedAt: new Date(),
    },
  });

  const pendingProduct = await prisma.product.findUniqueOrThrow({
    where: { id: "seed-bikes-2" },
  });
  await prisma.booking.upsert({
    where: { id: "seed-booking-pending" },
    update: {},
    create: {
      id: "seed-booking-pending",
      customerId: customer.id,
      vendorId: pendingProduct.vendorId,
      productId: pendingProduct.id,
      startDate: new Date(Date.now() + 8 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 9 * 24 * 60 * 60 * 1000),
      rentalDays: 1,
      rentAmount: 500,
      depositAmount: 2500,
      deliveryFee: 0,
      commissionAmount: 50,
      vendorPayoutAmount: 450,
      status: "PENDING_PAYMENT",
    },
  });

  await prisma.settings.upsert({
    where: { id: "platform" },
    update: {
      commissionPercent: 10,
      monthlySubscriptionFee: 100,
      homepageBanners: [
        { title: "Rent local, live more", titleTa: "உள்ளூரில் வாடகைக்கு எடுத்து மகிழுங்கள்", active: true },
        { title: "Verified Tamil Nadu shops", titleTa: "சரிபார்க்கப்பட்ட தமிழ்நாட்டு கடைகள்", active: true },
      ],
    },
    create: {
      id: "platform",
      commissionPercent: 10,
      monthlySubscriptionFee: 100,
      homepageBanners: [
        { title: "Rent local, live more", titleTa: "உள்ளூரில் வாடகைக்கு எடுத்து மகிழுங்கள்", active: true },
        { title: "Verified Tamil Nadu shops", titleTa: "சரிபார்க்கப்பட்ட தமிழ்நாட்டு கடைகள்", active: true },
      ],
    },
  });

  console.log(
    `Seeded admin ${admin.email}, ${vendors.length} vendors, ${productNumber} products, and a sample booking. Use SEED_DEMO_PASSWORD to sign in.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error("Database seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
