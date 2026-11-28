import { NextResponse } from 'next/server';
import { getHospitalDepartments } from '@/backend/services/hospital.service';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  const hospitalId = params.id;

  try {
    const services = await getHospitalDepartments(hospitalId);
    return NextResponse.json(services);
  } catch (error) {
    console.error(`Error fetching services for hospital ${hospitalId}:`, error);
    return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
  }
}
