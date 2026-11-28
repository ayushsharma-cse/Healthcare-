import { NextResponse } from 'next/server';
import { getAllApprovedHospitals } from '@/backend/services/hospital.service';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const hospitals = await getAllApprovedHospitals();
    return NextResponse.json(hospitals);
  } catch (error) {
    console.error("Error fetching hospitals:", error);
    return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
  }
}
