import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function DELETE(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;

        // Check if there are any transactions linked to this entity
        const linkedTransactions = await prisma.transaction.count({
            where: { entityId: id }
        });

        if (linkedTransactions > 0) {
            return NextResponse.json({
                error: 'Cannot delete entity: there are transactions linked to it. Please remove those transactions or change their entity first.'
            }, { status: 400 });
        }

        await prisma.entity.delete({
            where: { id }
        });

        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error('Delete entity error:', error);
        return NextResponse.json({ error: error.message || 'Failed to delete entity' }, { status: 500 });
    }
}
export async function PUT(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const { name, description } = await req.json();

        const entity = await prisma.entity.update({
            where: { id },
            data: { name, description }
        });

        return NextResponse.json(entity);
    } catch (error: any) {
        console.error('Update entity error:', error);
        return NextResponse.json({ error: error.message || 'Failed to update entity' }, { status: 500 });
    }
}
