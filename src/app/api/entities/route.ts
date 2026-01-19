import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET() {
    try {
        const entities = await prisma.entity.findMany();
        return NextResponse.json(entities);
    } catch (error) {
        return NextResponse.json({ error: 'Failed to fetch entities' }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { name, description } = body;

        const entity = await prisma.entity.create({
            data: { name, description }
        });

        return NextResponse.json(entity);
    } catch (error) {
        return NextResponse.json({ error: 'Failed to create entity' }, { status: 500 });
    }
}
