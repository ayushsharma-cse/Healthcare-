import { NextResponse } from 'next/server';
import { getSlotsByServiceAndDate } from '@/backend/services/slot.service';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  const serviceId = params.id;
  const { searchParams } = new URL(request.url);
  const dateStr = searchParams.get('date');

  if (!dateStr) {
    return NextResponse.json({ message: 'Date is required.' }, { status: 400 });
  }

  try {
    const result = await getSlotsByServiceAndDate(serviceId, dateStr);

    if (!result) {
      return NextResponse.json({ message: 'Service not found.' }, { status: 404 });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error(`Error fetching slots for service ${serviceId}:`, error);
    return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
  }
}
