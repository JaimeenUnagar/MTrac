import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { SplitwiseClient } from '@/lib/splitwise';

export async function DELETE(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const { splitwiseApiKey } = await req.json().catch(() => ({}));

        const transaction = await prisma.transaction.findUnique({
            where: { id }
        });

        if (!transaction) {
            return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });
        }

        // If it's a Splitwise transaction, try to delete from Splitwise too if key provided
        if (transaction.source === 'SPLITWISE' && transaction.externalId && splitwiseApiKey) {
            try {
                const client = new SplitwiseClient(splitwiseApiKey);
                await client.deleteExpense(transaction.externalId);
            } catch (swError: any) {
                console.error('Failed to delete from Splitwise:', swError.response?.data || swError.message);
            }
        }

        await prisma.transaction.delete({
            where: { id }
        });

        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error('Delete error:', error);
        return NextResponse.json({ error: error.message || 'Failed to delete transaction' }, { status: 500 });
    }
}

export async function PUT(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const body = await req.json();
        const { title, amount, date, category, entityId, splitwiseApiKey } = body;

        const existingTx = await prisma.transaction.findUnique({
            where: { id }
        });

        if (!existingTx) {
            return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });
        }

        // If it's a Splitwise transaction, try to update on Splitwise too if key provided
        if (existingTx.source === 'SPLITWISE' && existingTx.externalId && splitwiseApiKey) {
            try {
                const client = new SplitwiseClient(splitwiseApiKey);

                // 1. Fetch current expense state to see shares
                const swExpense = await client.getExpense(existingTx.externalId);
                const oldCost = parseFloat(swExpense.cost);
                const newCost = amount !== undefined ? parseFloat(amount) : oldCost;

                const updatePayload: any = {
                    description: title || swExpense.description,
                    cost: newCost.toFixed(2),
                    date: date ? new Date(date).toISOString() : swExpense.date,
                };

                // 2. If cost changed, we MUST recalculate shares to avoid "Shares is invalid"
                if (newCost !== oldCost) {
                    const ratio = newCost / oldCost;
                    let totalOwedCents = Math.round(newCost * 100);
                    let distributedOwedCents = 0;

                    swExpense.users.forEach((user: any, index: number) => {
                        // Rescale paid_share: Usually one person pays all, so we scale it
                        const oldPaid = parseFloat(user.paid_share);
                        const newPaid = (oldPaid * ratio).toFixed(2);
                        updatePayload[`users__${index}__user_id`] = user.user_id;
                        updatePayload[`users__${index}__paid_share`] = newPaid;

                        // Rescale owed_share: Scale based on ratio, and handle rounding for the last user
                        const oldOwed = parseFloat(user.owed_share);
                        let newOwed: string;

                        if (index === swExpense.users.length - 1) {
                            // Last user gets the remainder to ensure exact sum
                            newOwed = ((totalOwedCents - distributedOwedCents) / 100).toFixed(2);
                        } else {
                            const scaledOwedCents = Math.round(oldOwed * ratio * 100);
                            distributedOwedCents += scaledOwedCents;
                            newOwed = (scaledOwedCents / 100).toFixed(2);
                        }
                        updatePayload[`users__${index}__owed_share`] = newOwed;
                    });
                }

                const swResult = await client.updateExpense(existingTx.externalId, updatePayload);

                if (swResult && swResult.errors && Object.keys(swResult.errors).length > 0) {
                    const swErrMsg = Object.entries(swResult.errors)
                        .map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('; ');
                    throw new Error(`Splitwise validation failed: ${swErrMsg}`);
                }
            } catch (swError: any) {
                const detailedError = swError.response?.data || swError.message;
                console.error('Failed to update on Splitwise:', JSON.stringify(detailedError, null, 2));
                return NextResponse.json({
                    error: `Splitwise update failed: ${typeof detailedError === 'string' ? detailedError : JSON.stringify(detailedError)}`
                }, { status: 500 });
            }
        }

        const data: any = {};
        if (title !== undefined) data.title = title;
        if (amount !== undefined) data.amount = parseFloat(amount);
        if (date !== undefined) data.date = new Date(date);
        if (category !== undefined) data.category = category;
        if (entityId !== undefined) data.entityId = entityId || null;

        const transaction = await prisma.transaction.update({
            where: { id },
            data
        });

        return NextResponse.json(transaction);
    } catch (error: any) {
        console.error('Update error:', error);
        return NextResponse.json({ error: error.message || 'Failed to update transaction' }, { status: 500 });
    }
}
