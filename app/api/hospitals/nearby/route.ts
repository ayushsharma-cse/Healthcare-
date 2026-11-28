import { NextRequest, NextResponse } from "next/server";
import { getNearbyHospitals } from "@/backend/services/hospital.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const latParam = searchParams.get("lat");
    const lngParam = searchParams.get("lng");
    const radiusParam = searchParams.get("radius");
    const governmentOnly = searchParams.get("governmentOnly") !== "false";

    const userLat = latParam ? parseFloat(latParam) : null;
    const userLng = lngParam ? parseFloat(lngParam) : null;
    const maxRadius = radiusParam ? parseFloat(radiusParam) : null;

    const hospitals = await getNearbyHospitals({
      userLat,
      userLng,
      maxRadius,
      governmentOnly,
    });

    return NextResponse.json({
      success: true,
      userLocation:
        userLat !== null && userLng !== null
          ? { lat: userLat, lng: userLng }
          : null,
      count: hospitals.length,
      hospitals,
    });
  } catch (error) {
    console.error("Error fetching nearby hospitals:", error);
    return NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 }
    );
  }
}
