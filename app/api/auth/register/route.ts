import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcrypt';
import { Role } from '@prisma/client';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      role = 'PATIENT',
      name,
      email,
      password,
      phone,
      organization,
      badgeNumber,
      hospitalId,
      department,
      medicalCouncilNumber,
      passcode,
    } = body;

    // 1. Basic validation
    if (!name || !email || !password) {
      return NextResponse.json(
        { message: 'Name, email, and password are required.' },
        { status: 400 }
      );
    }

    const cleanEmail = String(email).trim().toLowerCase();

    // 2. Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (existingUser) {
      return NextResponse.json(
        { message: 'An account with this email address already exists. Please log in.' },
        { status: 409 }
      );
    }

    // 3. Role-specific validation
    let assignedRole: Role = Role.PATIENT;

    if (role === 'HOSPITAL_ADMIN') {
      if (!hospitalId) {
        return NextResponse.json(
          { message: 'Hospital selection is required for Hospital Administration.' },
          { status: 400 }
        );
      }
      const adminPasscode = process.env.HOSPITAL_ADMIN_PASSCODE || 'UK_GOVT_ADMIN_2026';
      if (passcode !== adminPasscode) {
        return NextResponse.json(
          { message: 'Invalid Hospital Administrative Security Passcode.' },
          { status: 403 }
        );
      }
      assignedRole = Role.HOSPITAL_ADMIN;
    } else if (role === 'DOCTOR') {
      if (!hospitalId) {
        return NextResponse.json(
          { message: 'Hospital selection is required for Doctor registration.' },
          { status: 400 }
        );
      }
      if (!medicalCouncilNumber) {
        return NextResponse.json(
          { message: 'State Medical Council Registration Number is required.' },
          { status: 400 }
        );
      }
      assignedRole = Role.DOCTOR;
    } else if (role === 'AGENT') {
      if (!badgeNumber) {
        return NextResponse.json(
          { message: 'Agent Badge ID or Volunteer ID is required.' },
          { status: 400 }
        );
      }
      assignedRole = Role.AGENT;
    }

    // 4. Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // 5. Create User
    const newUser = await prisma.user.create({
      data: {
        name: String(name).trim(),
        email: cleanEmail,
        password: hashedPassword,
        phone: phone ? String(phone).trim() : null,
        role: assignedRole,
        isEmailVerified: true,
        hospitalId: (assignedRole === Role.HOSPITAL_ADMIN || assignedRole === Role.DOCTOR) ? hospitalId : null,
        organization: organization ? String(organization).trim() : null,
        badgeNumber: badgeNumber ? String(badgeNumber).trim() : null,
        medicalCouncilNumber: medicalCouncilNumber ? String(medicalCouncilNumber).trim() : null,
        department: department ? String(department).trim() : null,
      },
    });

    // 6. If role is DOCTOR, register in Doctor directory for the hospital
    if (assignedRole === Role.DOCTOR && hospitalId) {
      try {
        const newDoctor = await prisma.doctor.create({
          data: {
            name: `Dr. ${String(name).trim().replace(/^Dr\.\s*/i, '')}`,
            specialty: department || 'General Medicine',
            hospitalId: hospitalId,
            userId: newUser.id,
          },
        });

        // Link doctorId back to user
        await prisma.user.update({
          where: { id: newUser.id },
          data: { doctorId: newDoctor.id },
        });
      } catch (docErr) {
        console.warn('Doctor directory entry warning:', docErr);
      }
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Account created successfully!',
        user: {
          id: newUser.id,
          name: newUser.name,
          email: newUser.email,
          role: newUser.role,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Registration error:', error);
    return NextResponse.json(
      { message: error?.message || 'Internal Server Error during registration.' },
      { status: 500 }
    );
  }
}
